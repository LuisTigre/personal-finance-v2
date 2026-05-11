curl -X POST 'https://pmtsbscmlzfoqxhhvkrj.supabase.co/auth/v1/token?grant_type=password' \
-H "apikey: $VITE_SUPABASE_ANON_KEY" \
-H "Content-Type: application/json" \
-d '{
  "email": "luis@example.com",
  "password": "YOUR_PASSWORD"
}' | jq -r '.access_token'
