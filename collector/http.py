"""Bounded, conditional HTTP fetching. Redirects are handled by callers."""
from __future__ import annotations

import base64
from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
import hashlib
import json
import math
from pathlib import Path
import re
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

USER_AGENT = "BlackFridayDealsCollector/1.0 (+https://github.com/vidhyav656/BlackFridayDeals)"
PRODUCT = "BlackFridayDealsCollector"
MAX_BYTES = 1_500_000
RETRY_STATUS = {408, 425, 429, 500, 502, 503, 504}


def origin(url: str) -> str:
    info = urlsplit(url)
    if (
        info.scheme != "https" or not info.hostname or info.username or info.password
        or info.port not in {None, 443} or "." not in info.hostname
        or not re.fullmatch(r"[a-z0-9.-]+", info.hostname) or not re.search(r"[a-z]", info.hostname)
        or info.hostname.endswith((".local", ".localhost", ".internal", ".test"))
    ):
        raise ValueError("Expected a public HTTPS URL")
    return f"https://{info.hostname}"


def atomic_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.{threading.get_ident()}.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    tmp.replace(path)


@dataclass(frozen=True)
class Response:
    status: int
    headers: dict[str, str]
    body: bytes
    checked_at: str
    cache_hit: bool = False

    def text(self) -> str:
        match = re.search(r"charset\s*=\s*[\"']?([\w-]+)", self.headers.get("content-type", ""), re.I)
        try:
            return self.body.decode(match[1] if match else "utf-8", "replace")
        except LookupError:
            return self.body.decode("utf-8", "replace")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None


class FetchError(RuntimeError):
    pass


def retry_seconds(value: str | None, now: datetime) -> float | None:
    if not value:
        return None
    try:
        if value.strip().isdigit():
            return float(int(value))
        stamp = parsedate_to_datetime(value)
        return max(0, (stamp - now).total_seconds())
    except (ValueError, TypeError, OverflowError):
        return None


class Client:
    def __init__(self, cache: Path, *, network: bool, timeout: float = 7,
                 min_interval: float = 1.5, retries: int = 2, max_retry_wait: float = 20,
                 now=time.time, wait=time.sleep):
        self.cache, self.network, self.timeout = cache, network, timeout
        self.min_interval, self.retries, self.max_retry_wait = min_interval, retries, max_retry_wait
        self.now, self.wait = now, wait
        self.last_request: dict[str, tuple[float, float]] = {}
        self.lock = threading.Lock()
        self.opener = build_opener(NoRedirect())

    def _pace(self, host: str, interval: float) -> None:
        with self.lock:
            now = self.now()
            last, previous_interval = self.last_request.get(host, (-math.inf, 0))
            interval = max(self.min_interval, interval)
            start = max(now, last + max(previous_interval, interval))
            self.last_request[host] = (start, interval)
        if start > self.now():
            self.wait(max(0, start - self.now()))

    def _request(self, url: str, headers: dict[str, str]) -> Response:
        request = Request(url, headers={"User-Agent": USER_AGENT, "Accept-Encoding": "identity", **headers})
        try:
            reply = self.opener.open(request, timeout=self.timeout)
        except HTTPError as error:
            reply = error
        with reply:
            headers = {key.lower(): value for key, value in reply.headers.items()}
            limit = MAX_BYTES if reply.code == 200 else 0
            body = reply.read(limit + 1) if limit else b""
            if len(body) > limit:
                raise FetchError("Response exceeds the byte limit")
            return Response(reply.code, headers, body, datetime.fromtimestamp(self.now(), UTC).isoformat())

    def fetch(self, url: str, *, ttl: int = 900, interval: float = 0,
              accept: str = "*/*") -> Response:
        host = origin(url)
        key = hashlib.sha256(f"{url}\n{accept}".encode()).hexdigest()
        cache_file = self.cache / f"{key}.json"
        try:
            cached = json.loads(cache_file.read_text(encoding="utf-8"))
            stored = Response(cached["status"], cached["headers"], base64.b64decode(cached["body"], validate=True),
                              cached["checked_at"], True)
            age = self.now() - datetime.fromisoformat(stored.checked_at).timestamp()
            if 0 <= age <= ttl:
                return stored
        except (OSError, ValueError, KeyError, TypeError):
            stored = None
        if not self.network:
            raise FetchError("Network disabled and no fresh cached response")
        headers = {"Accept": accept}
        if stored and stored.status == 200:
            for source, header in [("etag", "If-None-Match"), ("last-modified", "If-Modified-Since")]:
                if value := stored.headers.get(source):
                    headers[header] = value
        for attempt in range(self.retries + 1):
            self._pace(host, interval)
            try:
                result = self._request(url, headers)
            except (URLError, TimeoutError, OSError) as error:
                if attempt == self.retries:
                    raise FetchError(f"Connection failed ({type(error).__name__})") from error
                self.wait(min(self.max_retry_wait, 2 ** attempt))
                continue
            if result.status in RETRY_STATUS and attempt < self.retries:
                delay = retry_seconds(result.headers.get("retry-after"), datetime.fromtimestamp(self.now(), UTC))
                if delay is not None and delay > self.max_retry_wait:
                    break
                self.wait(delay if delay is not None else min(self.max_retry_wait, 2 ** attempt))
                continue
            break
        if result.status == 304 and stored and stored.status == 200:
            result = Response(200, {**stored.headers, **result.headers}, stored.body, result.checked_at)
        if result.status in {200, 404, 410}:
            atomic_json(cache_file, {"status": result.status, "headers": {k: v for k, v in result.headers.items()
                         if k in {"content-type", "etag", "last-modified"}}, "checked_at": result.checked_at,
                         "body": base64.b64encode(result.body).decode()})
        return result


def normalized_path(value: str) -> str:
    def replace(match):
        char = chr(int(match[0][1:], 16))
        return char if char.isascii() and (char.isalnum() or char in "-._~") else match[0].upper()
    return re.sub(r"%[0-9a-fA-F]{2}", replace, quote(value, safe="/:?&=;,+@*%$!'-._~()[]"))


def robots_rule(body: str, url: str) -> tuple[bool, float]:
    """Match product groups and wildcard rules. Honor the longest match."""
    groups = []
    agents, rules, delay, has_rules = [], [], 0.0, False
    for raw in body.splitlines():
        key, sep, value = raw.split("#", 1)[0].partition(":")
        if not sep:
            continue
        key, value = key.strip().lower(), value.strip()
        if key == "user-agent":
            if has_rules:
                groups.append((agents, rules, delay))
                agents, rules, delay, has_rules = [], [], 0.0, False
            if value:
                agents.append(value.lower())
        elif agents and key in {"disallow", "allow", "crawl-delay"}:
            has_rules = True
            if key == "crawl-delay":
                try:
                    seconds = float(value)
                    if math.isfinite(seconds) and seconds > 0:
                        delay = max(delay, seconds)
                except ValueError:
                    pass
            elif value.startswith("/"):
                rules.append((key == "allow", normalized_path(value)))
    groups.append((agents, rules, delay))
    product = PRODUCT.lower()
    specific = [group for group in groups if any(agent != "*" and product.startswith(agent) for agent in group[0])]
    applicable = specific or [group for group in groups if "*" in group[0]]
    parts = urlsplit(url)
    path = normalized_path((parts.path or "/") + ("?" + parts.query if parts.query else ""))
    matches = []
    for _, directives, _ in applicable:
        for allowed, rule in directives:
            suffix = "$" if rule.endswith("$") else ""
            pattern = re.escape(rule.removesuffix("$") if suffix else rule).replace(r"\*", ".*") + suffix
            if re.match(pattern, path):
                matches.append((len(rule.replace("*", "").removesuffix("$")), allowed))
    return (max(matches)[1] if matches else True, max((group[2] for group in applicable), default=0.0))


def robots(client: Client, url: str, *, interval: float = 0) -> dict:
    location = origin(url) + "/robots.txt"
    try:
        result = client.fetch(location, ttl=3600, accept="text/plain", interval=interval)
        if result.status in {301, 302, 307, 308} and (redirect := result.headers.get("location")):
            target = urljoin(location, redirect)
            from_host = urlsplit(location).hostname.removeprefix("www.")
            to_host = urlsplit(origin(target)).hostname.removeprefix("www.")
            if from_host == to_host and urlsplit(target).path == "/robots.txt" and not urlsplit(target).query:
                result = client.fetch(target, ttl=3600, accept="text/plain", interval=interval)
                location = target
    except (FetchError, ValueError) as error:
        return {"url": location, "status": "unavailable", "detail": str(error), "allowed": False}
    info = {"url": location, "httpStatus": result.status, "checkedAt": result.checked_at}
    if result.status in {404, 410}:
        return {**info, "status": "absent", "allowed": True, "delaySeconds": 0}
    if result.status != 200 or re.match(r"\s*<", result.text()):
        return {**info, "status": "unavailable", "allowed": False}
    allowed, delay = robots_rule(result.text(), url)
    return {**info, "status": "accessible", "allowed": allowed, "delaySeconds": delay}
