import base64
import os
import unittest
from unittest.mock import patch

import httpx
from api import lawhelp as api

PDF = base64.b64encode(b"%PDF-1.4\n% test fixture\n%%EOF").decode()
LINK = "https://news.google.com/rss/articles/demo"


class LawHelpTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()
        env = patch.dict(os.environ, VITE_SUPABASE_URL="https://example.invalid",
                         VITE_SUPABASE_ANON_KEY="public-test", GOOGLE_API_KEY="test",
                         PINECONE_API_KEY="test", PINECONE_INDEX_HOST="test.pinecone.io")
        env.start()
        self.addCleanup(env.stop)

    def post(self, **body):
        return self.client.post("/api/lawhelp", json=body, headers={"Authorization": "Bearer fixture"})

    def test_no_session(self):
        with patch.object(api.httpx, "request") as send:
            reply = self.client.post("/api/lawhelp", json={"action": "chat"})
            self.assertEqual(reply.status_code, 401)
            self.assertIn("no-store", reply.headers["Cache-Control"])
            send.assert_not_called()

    def test_invalid_session(self):
        with patch.object(api.httpx, "request", return_value=httpx.Response(403)) as send:
            self.assertEqual(self.post(action="document", pdf=PDF).status_code, 401)
            self.assertEqual(send.call_count, 1)

    @patch.object(api, "authenticate", return_value="user1")
    def test_bad_input(self, _):
        with patch.object(api, "remote") as call:
            for payload in [dict(action="document", pdf="12345678"), dict(action="ask"),
                            dict(action="search", topic="private name", days_back=5, max_results=1),
                            dict(action="chat", history=[], msg=""), dict(action="analyze", articles=[])]:
                self.assertEqual(self.post(**payload).status_code, 400)
            call.assert_not_called()

    def test_chat_does_not_share_memory_or_tokens(self):
        def respond(method, url, **options):
            if url.endswith("/auth/v1/user"):
                return httpx.Response(200, json={"id": "test"})
            self.assertNotIn("Bearer fixture", str(options))
            if url.endswith("/search"):
                return httpx.Response(200, json={"result": {"hits": [{"fields": {"chunk_text": "Example"}}]}})
            self.assertEqual(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent")
            self.assertEqual(options["headers"]["x-goog-api-key"], "test")
            self.assertNotIn("Authorization", options["headers"])
            return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "reply"}]}}]})
        with patch.object(api.httpx, "request", side_effect=respond) as call:
            self.assertEqual(self.post(action="chat", msg="private-first", history=[]).json["response"], "reply")
            self.assertEqual(self.post(action="chat", msg="another", history=[]).status_code, 200)
            self.assertNotIn("private-first", str(call.call_args))
            self.assertIn("Example", str(call.call_args))

    @patch.object(api, "authenticate", return_value="test")
    def test_chat_history_and_references(self, _):
        history = [{"sender": "user", "text": "First turn"}, {"sender": "bot", "text": "First response"}]
        with patch.object(api, "retrieve", return_value=[{"source": "Sample", "page": 3}]) as search, \
                patch.object(api, "gemini", return_value="Follow-up") as generate:
            reply = self.post(action="chat", msg="Next turn", history=history)
            self.assertEqual(reply.json, {"response": "Follow-up"})
            search.assert_called_once_with("Next turn")
            for value in ["First turn", "First response", "Next turn", "Sample"]:
                self.assertIn(value, generate.call_args.args[0])

    @patch.object(api, "authenticate", return_value="test")
    def test_invalid_history_fails_before_provider_calls(self, _):
        with patch.object(api, "remote") as send:
            for history in [[{"sender": "system", "text": "test"}], [{"sender": "user", "text": "a"}] * 9]:
                self.assertEqual(self.post(action="chat", msg="test", history=history).status_code, 400)
            send.assert_not_called()

    @patch.object(api, "authenticate", return_value="test")
    @patch.object(api, "retrieve", return_value=[])
    def test_chat_quota_has_no_fallback(self, _, __):
        with patch.object(api.httpx, "request", return_value=httpx.Response(429, text="private")) as send:
            reply = self.post(action="chat", msg="test")
            self.assertEqual(reply.status_code, 429)
            self.assertNotIn("private", reply.text)
            self.assertEqual(send.call_count, 1)

    @patch.object(api, "authenticate", return_value="test")
    def test_pdf_is_required_each_time(self, _):
        with patch.object(api, "gemini", return_value="sample") as generate:
            self.assertEqual(self.post(action="document", pdf=PDF, language="Marathi").json["answer"], "sample")
            self.assertEqual(self.post(action="ask", question="when?").status_code, 400)
            self.assertEqual(self.post(action="ask", pdf=PDF, question="when?").status_code, 200)
            self.assertEqual(generate.call_count, 2)

    @patch.object(api, "authenticate", return_value="test")
    def test_case_workflow(self, _):
        with patch.object(api, "gemini", return_value={"topic": "consumer protection", "summary": "example"}):
            result = self.post(action="case", pdf=PDF).json
        rss = f"<rss><channel><item><title>Example</title><link>{LINK}</link></item></channel></rss>"
        with patch.object(api, "remote", return_value=httpx.Response(200, text=rss)) as call:
            articles = self.post(action="search", topic=result["topic"], summary="private", days_back=7, max_results=2).json["articles"]
            self.assertNotIn("private", str(call.call_args))
        with patch.object(api, "gemini", return_value={"alerts": [{"index": 0, "impact": "Check details"}]}):
            result = self.post(action="analyze", articles=articles, summary=result["summary"]).json
            self.assertEqual(result["alerts"][0]["article_link"], LINK)

    @patch.object(api, "authenticate", return_value="user")
    def test_provider_errors_do_not_echo_secrets(self, _):
        with patch.object(api.httpx, "request", return_value=httpx.Response(429, text="private-detail")):
            reply = self.post(action="document", pdf=PDF)
            self.assertEqual(reply.status_code, 429)
            self.assertNotIn("private-detail", reply.text)
