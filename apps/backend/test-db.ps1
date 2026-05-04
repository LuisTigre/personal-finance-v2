$envQuery = "SELECT e.id, u.email, e.name FROM environments e JOIN users u ON e.owner_id = u.id LIMIT 5;"
docker exec persfinance_postgres psql -U postgres -d financas_db -c $envQuery

$txQuery = "SELECT t.id, t.is_reviewed, t.merchant FROM transactions t JOIN environments e ON t.environment_id = e.id WHERE t.parent_id IS NULL LIMIT 5;"
docker exec persfinance_postgres psql -U postgres -d financas_db -c $txQuery
