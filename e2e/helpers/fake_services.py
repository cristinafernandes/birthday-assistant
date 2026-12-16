"""Stand-ins for OpenRouter and the browsers' push services in browser tests, so they never call real ones.

OpenRouter (/api/v1/chat/completions) understands a few fixed phrases: "add <name> on <day>/<month>
[as <label>]" and "when is <name>'s birthday?". Anything else is echoed back as "You said: ...".

Push (/push/<device>) accepts notifications and counts them; GET /push/received returns the count.
"""

import json
import re
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer


def text(content: str) -> dict:
    return {"role": "assistant", "content": content}


def tool(name: str, arguments: dict) -> dict:
    call = {"id": "call_1", "type": "function", "function": {"name": name, "arguments": json.dumps(arguments)}}
    return {"role": "assistant", "content": None, "tool_calls": [call]}


def answer(messages: list[dict]) -> dict:
    last = messages[-1]
    if last["role"] == "tool":
        result = json.loads(last["content"])
        if isinstance(result, list):
            found = [f"{p['name']} is on {p['birth_day']}/{p['birth_month']}" for p in result]
            return text(". ".join(found) or "Nobody by that name.")
        if "error" in result:
            return text(f"Sorry: {result['error']}")
        return text(f"Saved {result['name']}.")

    said = last["content"].strip()
    if match := re.fullmatch(r"add (.+) on (\d{1,2})/(\d{1,2})(?: as (.+))?", said, re.IGNORECASE):
        arguments = {"name": match[1], "birth_day": int(match[2]), "birth_month": int(match[3])}
        if match[4]:
            arguments["label"] = match[4]
        return tool("add_person", arguments)
    if match := re.fullmatch(r"when is (.+)'s birthday\??", said, re.IGNORECASE):
        return tool("find_people", {"name": match[1]})
    return text(f"You said: {said}")


pushes_received = 0


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.reply({"status": "ok", "pushes_received": pushes_received})

    def do_POST(self):
        global pushes_received
        content = self.rfile.read(int(self.headers["Content-Length"]))
        if self.path.startswith("/push/"):
            assert self.headers["Authorization"].startswith("vapid ")
            pushes_received += 1
            return self.reply({}, status=201)
        request = json.loads(content)
        assert request["provider"] == {"data_collection": "deny"}
        message = answer(request["messages"])
        finish = "tool_calls" if message.get("tool_calls") else "stop"
        self.reply({
            "id": "fake", "object": "chat.completion", "created": 0, "model": request["model"],
            "choices": [{"index": 0, "finish_reason": finish, "message": message}],
        })

    def reply(self, body: dict, status: int = 200):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", int(sys.argv[1])), Handler).serve_forever()
