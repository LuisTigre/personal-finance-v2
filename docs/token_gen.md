curl -X POST 'http://127.0.0.1:8081/api/auth/login' \
-H "Content-Type: application/json" \
-d '{
  "email": "luis@example.com",
  "password": "YOUR_PASSWORD"
}' | jq -r '.token'
