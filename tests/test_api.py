import os
import tempfile
import time
import unittest
from unittest.mock import AsyncMock, patch

# Provide safe dummy env vars before importing app / telegram_bot
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key")
os.environ.setdefault("SUPABASE_ANON_KEY", "test-anon-key")
os.environ.setdefault("TELEGRAM_BOT_TOKEN", "")

from fastapi.testclient import TestClient

import app as taskboard_app
from telegram_bot import TelegramTokenStore


FAKE_AUTH_USER = {"id": "auth-uuid-123", "email": "alice@example.com", "user_metadata": {"name": "Alice"}}
FAKE_PROFILE = {"id": 42, "auth_id": "auth-uuid-123", "name": "Alice", "email": "alice@example.com"}


class TaskBoardBackendTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(taskboard_app.app)

    def test_health_liveness(self) -> None:
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json(), {"ok": True, "status": "alive"})

    def test_readiness_ok_and_degraded(self) -> None:
        with patch.object(taskboard_app.sb, "request", new=AsyncMock(return_value=[{"id": 1}])):
            resp = self.client.get("/api/ready")
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json(), {"ok": True, "status": "ready"})
            self.assertNotIn("database", resp.text)
            self.assertNotIn("supabase", resp.text.lower())

        with patch.object(taskboard_app.sb, "request", new=AsyncMock(side_effect=RuntimeError("secret-db-host"))):
            resp = self.client.get("/api/ready")
            self.assertEqual(resp.status_code, 503)
            body = resp.json()
            self.assertEqual(body, {"ok": False, "status": "degraded"})
            self.assertNotIn("secret-db-host", str(body))
            self.assertNotIn("database", resp.text)

    def test_api_docs_are_not_exposed(self) -> None:
        for path in ("/docs", "/redoc", "/openapi.json"):
            resp = self.client.get(path)
            self.assertNotIn("Swagger UI", resp.text)
            self.assertNotIn('"openapi":', resp.text)

    def test_security_headers_are_set(self) -> None:
        resp = self.client.get("/api/health")
        self.assertEqual(resp.headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(resp.headers.get("x-frame-options"), "DENY")
        self.assertEqual(resp.headers.get("referrer-policy"), "strict-origin-when-cross-origin")
        self.assertEqual(resp.headers.get("cache-control"), "no-store")

    def test_cors_rejects_untrusted_origins(self) -> None:
        allowed = self.client.get("/api/health", headers={"origin": "https://taskboard7.up.railway.app"})
        self.assertEqual(allowed.headers.get("access-control-allow-origin"), "https://taskboard7.up.railway.app")

        blocked = self.client.get("/api/health", headers={"origin": "https://untrusted.example"})
        self.assertNotIn("access-control-allow-origin", blocked.headers)

    def test_protected_routes_require_auth(self) -> None:
        for path in ("/api/me", "/api/tasks", "/api/leaderboard", "/api/rest/tasks"):
            resp = self.client.get(path)
            self.assertEqual(resp.status_code, 401, f"Expected 401 for {path}")

        resp = self.client.post("/api/auth/password", json={"new_password": "newpassword123"})
        self.assertEqual(resp.status_code, 401)

    def test_quick_notes_allows_updated_at_and_rejects_unknown(self) -> None:
        with (
            patch.object(taskboard_app, "supabase_auth_request", new=AsyncMock(return_value=FAKE_AUTH_USER)),
            patch.object(taskboard_app.sb, "request", new=AsyncMock(side_effect=[[FAKE_PROFILE], [{"id": 1, "content": "hi"}]])) as mock_sb,
        ):
            resp = self.client.patch(
                "/api/rest/quick_notes?user_id=eq.999",
                headers={"authorization": "Bearer tok"},
                json={"content": "hi", "updated_at": "2026-12-16T00:00:00Z"},
            )
            self.assertEqual(resp.status_code, 200)
            # Verify user_id isolation forced eq.42 instead of eq.999
            patch_call = mock_sb.await_args_list[1]
            self.assertIn(("user_id", "eq.42"), patch_call.kwargs["params"])
            self.assertNotIn(("user_id", "eq.999"), patch_call.kwargs["params"])

        with (
            patch.object(taskboard_app, "supabase_auth_request", new=AsyncMock(return_value=FAKE_AUTH_USER)),
            patch.object(taskboard_app.sb, "request", new=AsyncMock(return_value=[FAKE_PROFILE])),
        ):
            bad = self.client.patch(
                "/api/rest/quick_notes",
                headers={"authorization": "Bearer tok"},
                json={"content": "hi", "evil_col": "x"},
            )
            self.assertEqual(bad.status_code, 400)

    def test_rest_proxy_preserves_duplicate_date_filters(self) -> None:
        with (
            patch.object(taskboard_app, "supabase_auth_request", new=AsyncMock(return_value=FAKE_AUTH_USER)),
            patch.object(taskboard_app.sb, "request", new=AsyncMock(side_effect=[[FAKE_PROFILE], []])) as mock_sb,
        ):
            resp = self.client.get(
                "/api/rest/routine_logs?date=gte.2026-12-01&date=lte.2026-12-31&user_id=eq.999",
                headers={"authorization": "Bearer tok"},
            )
            self.assertEqual(resp.status_code, 200)
            params = mock_sb.await_args_list[1].kwargs["params"]
            self.assertIn(("date", "gte.2026-12-01"), params)
            self.assertIn(("date", "lte.2026-12-31"), params)
            self.assertIn(("user_id", "eq.42"), params)
            self.assertNotIn(("user_id", "eq.999"), params)

    def test_users_patch_blocks_protected_fields(self) -> None:
        with (
            patch.object(taskboard_app, "supabase_auth_request", new=AsyncMock(return_value=FAKE_AUTH_USER)),
            patch.object(taskboard_app.sb, "request", new=AsyncMock(return_value=[FAKE_PROFILE])),
        ):
            resp = self.client.patch(
                "/api/rest/users",
                headers={"authorization": "Bearer tok"},
                json={"xp_total": 9999},
            )
            self.assertEqual(resp.status_code, 400)

    def test_password_update_uses_user_token(self) -> None:
        with patch.object(taskboard_app, "supabase_auth_request", new=AsyncMock(return_value={"id": "auth-uuid-123"})) as mock_auth:
            resp = self.client.post(
                "/api/auth/password",
                headers={"authorization": "Bearer user-access-tok"},
                json={"new_password": "newSecurePassword1"},
            )
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json(), {"ok": True})
            mock_auth.assert_awaited_once()
            call_kwargs = mock_auth.await_args.kwargs
            self.assertEqual(call_kwargs["headers"]["authorization"], "Bearer user-access-tok")

    def test_leaderboard_sanitizes_db_errors(self) -> None:
        with (
            patch.object(taskboard_app, "supabase_auth_request", new=AsyncMock(return_value=FAKE_AUTH_USER)),
            patch.object(taskboard_app.sb, "request", new=AsyncMock(side_effect=[[FAKE_PROFILE], RuntimeError("pg_password_leak")])),
        ):
            resp = self.client.get("/api/leaderboard?date=all", headers={"authorization": "Bearer tok"})
            self.assertEqual(resp.status_code, 500)
            self.assertNotIn("pg_password_leak", resp.text)

    def test_telegram_token_store_single_use_and_expiry(self) -> None:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmpdir:
            store = TelegramTokenStore(os.path.join(tmpdir, "tokens.sqlite3"))
            now = time.time()
            store.create("tok1", now)
            store.update("tok1", {"telegram_id": 101, "display_name": "Bob", "verified": True})
            consumed = store.consume_verified("tok1", now + 10)
            self.assertIsNotNone(consumed)
            self.assertEqual(consumed["telegram_id"], 101)
            # Replay must fail
            self.assertIsNone(store.consume_verified("tok1", now + 11))

            store.create("tok_old", now - 400)
            store.update("tok_old", {"telegram_id": 102, "verified": True})
            self.assertIsNone(store.consume_verified("tok_old", now))

    def test_recover_password_endpoint(self) -> None:
        with patch.object(taskboard_app, "supabase_auth_request", new=AsyncMock(return_value={})) as mock_auth:
            resp = self.client.post("/api/auth/recover", json={"email": "alice@example.com"})
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json(), {"ok": True})
            mock_auth.assert_awaited_once()

    def test_spa_fallback_does_not_intercept_api(self) -> None:
        resp_api = self.client.get("/api/does-not-exist")
        self.assertEqual(resp_api.status_code, 404)

        resp_spa = self.client.get("/calendar")
        self.assertEqual(resp_spa.status_code, 200)
        self.assertIn("text/html", resp_spa.headers.get("content-type", ""))


if __name__ == "__main__":
    unittest.main()
