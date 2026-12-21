<?php

declare(strict_types=1);

/**
 * One consistent view of the existing two collections, including their shared
 * ordering. All writes compare the client's last read inside the transaction.
 * A stale client gets a fresh snapshot and rebases before trying again.
 */
final class SyncController
{
    public function __construct(
        private readonly PDO $db,
        private readonly Auth $auth,
        private readonly TodosController $todos,
    ) {
    }

    public function sync(bool $write): never
    {
        header('Cache-Control: no-store');
        $user = $this->auth->requireUser()['id'];
        $input = $write ? json_input(16 * 1024 * 1024) : [];
        $this->db->beginTransaction();
        if ($write) {
            if (($input['user'] ?? null) !== $user) {
                json_error('wrong_account', 403);
            }
            $this->db->prepare('SELECT id FROM users WHERE id = ? FOR UPDATE')->execute([$user]);
        }
        $snapshot = $this->snapshot($user, $write);
        $applied = false;
        if ($write && ($input['revision'] ?? null) === $snapshot['revision']) {
            $this->apply($user, $snapshot['cards'], $input);
            $snapshot = $this->snapshot($user, true);
            $applied = true;
        }
        $this->db->commit();
        if (!$write && ($_GET['revision'] ?? null) === $snapshot['revision']) {
            http_response_code(204);
            exit;
        }
        json_response($snapshot + ['applied' => $applied, 'user' => $user]);
    }

    private function snapshot(string $user, bool $lock): array
    {
        $cards = [];
        foreach (['notes', 'todos'] as $table) {
            $stmt = $this->db->prepare("SELECT * FROM $table WHERE user_id = ? ORDER BY sort_order, id"
                . ($lock ? ' FOR UPDATE' : ''));
            $stmt->execute([$user]);
            foreach ($stmt as $row) {
                $card = ['id' => $row['id'], 'order' => (int) $row['sort_order']];
                if ($table === 'notes') {
                    $name = $row['title'] !== '' ? $row['title']
                        : mb_substr(explode("\n", trim($row['content']))[0], 0, 48);
                    $card += ['kind' => 'note', 'title' => $row['title'], 'name' => $name,
                        'text' => $row['content']];
                } else {
                    $items = json_decode($row['items'], true, flags: JSON_THROW_ON_ERROR);
                    $card += ['kind' => 'list', 'name' => $row['title'], 'items' =>
                        array_map(static fn ($i) => [
                            'id' => $i['id'], 'text' => $i['text'], 'qty' => $i['qty'] ?? '',
                            'done' => $i['completed'], 'createdAt' => $i['createdAt'],
                        ], $items)];
                }
                $cards[] = $card;
            }
        }
        usort($cards, static fn ($a, $b) => $a['order'] <=> $b['order']);
        foreach ($cards as &$card) {
            unset($card['order']);
        }
        return ['revision' => hash('sha256', json_encode($cards, JSON_THROW_ON_ERROR)), 'cards' => $cards];
    }

    private function apply(string $user, array $cards, array $input): void
    {
        foreach (['changes', 'deleted', 'order'] as $key) {
            if (!is_array($input[$key] ?? null) || !array_is_list($input[$key])) {
                json_error('invalid_batch', 400);
            }
        }
        $existing = array_column($cards, 'kind', 'id');
        $kinds = $existing;
        foreach ($input['deleted'] as $id) {
            if (!is_string($id) || !isset($kinds[$id])) {
                json_error('invalid_delete', 400);
            }
            $table = $kinds[$id] === 'note' ? 'notes' : 'todos';
            $this->db->prepare("DELETE FROM $table WHERE id = ? AND user_id = ?")->execute([$id, $user]);
            unset($kinds[$id]);
        }
        foreach ($input['changes'] as $card) {
            $id = $card['id'] ?? null;
            $kind = $card['kind'] ?? null;
            if (!is_string($id) || !is_uuid($id) || !in_array($kind, ['note', 'list'], true)
                || (isset($existing[$id]) && ($kinds[$id] ?? null) !== $kind)) {
                json_error('invalid_card', 400);
            }
            $this->writeCard($user, $card, isset($kinds[$id]));
            $kinds[$id] = $kind;
        }
        $reorder = array_keys($existing) !== $input['order'];
        foreach ($input['order'] as $index => $id) {
            if (!is_string($id) || !isset($kinds[$id])) {
                json_error('invalid_order', 400);
            }
            if ($reorder) {
                $table = $kinds[$id] === 'note' ? 'notes' : 'todos';
                $this->db->prepare("UPDATE $table SET sort_order = ? WHERE id = ? AND user_id = ?")
                    ->execute([$index, $id, $user]);
            }
            unset($kinds[$id]);
        }
        if ($kinds) {
            json_error('incomplete_order', 400);
        }
    }

    private function writeCard(string $user, array $card, bool $exists): void
    {
        $note = $card['kind'] === 'note';
        $table = $note ? 'notes' : 'todos';
        $title = $card[$note ? 'title' : 'name'] ?? null;
        if (!is_string($title) || mb_strlen($title) > 500) {
            json_error('invalid_title', 400);
        }
        $now = now_sql();
        $values = ['title' => $title, 'updated_at' => $now];
        if ($note) {
            if (!is_string($card['text'] ?? null) || strlen($card['text']) > 1048576) {
                json_error('invalid_content', 400);
            }
            $values['content'] = $card['text'];
        } else {
            $rows = $card['items'] ?? null;
            if (!is_array($rows) || !array_is_list($rows) || count($rows) > 500) {
                json_error('invalid_items', 400);
            }
            $items = [];
            foreach ($rows as $item) {
                if (!is_array($item)) {
                    json_error('invalid_items', 400);
                }
                $item['completed'] = $item['done'] ?? null;
                $item['createdAt'] ??= sql_to_iso($now);
                $items[] = $item;
            }
            $values['items'] = $this->todos->validateItems($items);
            $values['total_count'] = count($items);
            $values['completed_count'] = count(array_filter(array_column($items, 'completed')));
        }
        if ($exists) {
            $assign = implode(' = ?, ', array_keys($values)) . ' = ?';
            $this->db->prepare("UPDATE $table SET $assign WHERE id = ? AND user_id = ?")
                ->execute([...array_values($values), $card['id'], $user]);
        } else {
            $values += ['id' => $card['id'], 'user_id' => $user, 'created_at' => $now,
                'sort_order' => 0, 'color' => $note ? '#C5E1D1' : '#FFB471'];
            $columns = implode(',', array_keys($values));
            $marks = implode(',', array_fill(0, count($values), '?'));
            $this->db->prepare("INSERT INTO $table ($columns) VALUES ($marks)")->execute(array_values($values));
        }
    }
}
