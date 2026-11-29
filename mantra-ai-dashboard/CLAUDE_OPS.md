# CLAUDE_OPS.md — Mantra AI Dashboard Operations Manual

**For humans who need to operate, debug, and maintain Mantra AI Dashboard.**

---

## Infrastructure

### Services Running

| Service | URL | Port | Auth |
|---|---|---|---|
| Mantra AI Dashboard | https://ai.mantraroom.my.id | 3001 | NextAuth |
| Mantra Forge | https://mantraroom.my.id | 3000 | NextAuth |
| GOWA REST | http://127.0.0.1:3080 | 3080 | admin:hermes123 |
| GOWA Public | https://wa.mantraroom.my.id | 443 | Basic Auth |
| Zetta CRM | http://localhost:3002 | 3002 | TBD |

### DNS

```
ai.mantraroom.my.id     → A 43.157.223.29 (VPS IP)
wa.mantraroom.my.id     → A 43.157.223.29
mantraroom.my.id        → A 43.157.223.29
```

---

## Monitoring

### Check GOWA Status

```bash
curl -sf -u admin:hermes123 "http://127.0.0.1:3080/devices" | jq .
```

Expected: `{"code":"SUCCESS","message":"Device mantraskill status: logged_in"}`

### Check Dashboard Health

```bash
curl -sf "https://ai.mantraroom.my.id/api/health" | jq .
```

### Check Recent Inbound

```bash
curl -sf "https://ai.mantraroom.my.id/api/wa-inbound?limit=10" | jq .
```

---

## Debugging

### Webhook Not Reaching Dashboard

1. Check GOWA is forwarding: `curl -sf -u admin:hermes123 "http://127.0.0.1:3080/webhook/list"`
2. Check nginx logs: `tail -f /var/log/nginx/ai.mantraroom.my.id.log`
3. Check dashboard logs: `pm2 logs mantra-ai-dashboard`
4. Test webhook manually: see CLAUDE.md Step 3 verification

### AI Not Replying

1. Check pending inbound: `SELECT * FROM whatsapp_inbound WHERE status = 'pending' LIMIT 5`
2. Check Hermes agents running: `ps aux | grep -E "wa-inbound|rag|pipeline"`
3. Check OpenAI API key: `curl https://api.openai.com/v1/models -H "Authorization: Bearer $OPENAI_API_KEY" | jq .`
4. Check pgvector search: run a test search in Supabase SQL Editor

### GOWA Device Disconnected

```bash
# SSH into VPS
ssh root@mantraroom.my.id

# Restart GOWA
cd /opt/gowa
./whatsapp restart

# Or via Docker
docker restart gowa
```

---

## Maintenance

### Restart All Services

```bash
# On VPS
cd /opt/mantra-ai-dashboard
pm2 restart all

# Or via Docker
docker-compose restart
```

### Update Knowledge Base Embeddings

After adding new KB entries, trigger re-embed:

```bash
curl -X POST "https://ai.mantraroom.my.id/api/kb/embed-all" \
  -H "Authorization: Bearer $CRON_SECRET"
```

### Backup Database

```bash
# Supabase: use Supabase dashboard → backups
# Or pg_dump
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql
```

---

## Cron Jobs

| Job | Schedule | Command |
|---|---|---|
| Process pending inbound | Every 1 min | Hermes wa-inbound-agent |
| Follow-up sequences | Every 5 min | Hermes pipeline-agent |
| KB re-embed check | Daily | `curl -X POST /api/kb/embed-all` |

---

## Alerting

Set up via Hermes cron job:

```bash
# Alert if GOWA device disconnected
*/5 * * * * curl -sf "http://127.0.0.1:3080/devices" | grep -q logged_in || \
  echo "GOWA DISCONNECTED" | send-alert
```

---

## Useful SQL Queries

```sql
-- Recent inbound messages
SELECT created_at, jid, body, status FROM whatsapp_inbound
ORDER BY created_at DESC LIMIT 20;

-- Lead pipeline summary
SELECT pipeline_stage, COUNT(*) FROM leads GROUP BY pipeline_stage;

-- Unreplied messages > 5 min old
SELECT * FROM whatsapp_inbound
WHERE status = 'pending' AND created_at < NOW() - INTERVAL '5 minutes';

-- KB search test
SELECT id, title, 1 - (embedding <=> '[0.1,...]') as similarity
FROM knowledge_base_embeddings
ORDER BY embedding <=> '[0.1,...]'
LIMIT 5;
```
