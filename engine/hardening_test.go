package engine

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// ---------------------------------------------------------------------------
// Hardening tests (AD-4): security headers, Origin "null", inline file
// serving, constant-time secret compare and guest-key brute-force guard.
// ---------------------------------------------------------------------------

func noRedirectClient() *http.Client {
	return &http.Client{
		Timeout:       3 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
}

func getWith(t *testing.T, cl *http.Client, url, host string, cookies ...*http.Cookie) *http.Response {
	t.Helper()
	req, _ := http.NewRequest("GET", url, nil)
	if host != "" {
		req.Host = host
	}
	for _, c := range cookies {
		req.AddCookie(c)
	}
	resp, err := cl.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	return resp
}

func TestHardening_SecurityHeadersOnUIAndAPI(t *testing.T) {
	app := startTestApp(t)
	base := fmt.Sprintf("http://127.0.0.1:%d", app.Port())
	local := fmt.Sprintf("127.0.0.1:%d", app.Port())
	cl := noRedirectClient()
	cases := []struct {
		path, host string
		code       int
	}{
		{"/", local, 200},
		{"/app.js", local, 200},
		{"/api/state", local, 200},            // owner API
		{"/api/state", "192.168.1.50:1", 401}, // guest without key
		{"/api/inbox/file?id=x", local, 404},  // file route
		{"/api/settings", local, 403},         // GET on a write route
	}
	for _, c := range cases {
		resp := getWith(t, cl, base+c.path, c.host)
		if resp.StatusCode != c.code {
			t.Fatalf("%s: status %d, want %d", c.path, resp.StatusCode, c.code)
		}
		h := resp.Header
		want := map[string]string{
			"X-Content-Type-Options": "nosniff",
			"X-Frame-Options":        "DENY",
			"Referrer-Policy":        "no-referrer",
		}
		for k, v := range want {
			if h.Get(k) != v {
				t.Fatalf("%s: %s = %q, want %q", c.path, k, h.Get(k), v)
			}
		}
		if h.Get("Permissions-Policy") == "" {
			t.Fatalf("%s: missing Permissions-Policy", c.path)
		}
		csp := h.Get("Content-Security-Policy")
		if !strings.Contains(csp, "frame-ancestors 'none'") || !strings.Contains(csp, "default-src") {
			t.Fatalf("%s: weak CSP %q", c.path, csp)
		}
		if c.path == "/" || c.path == "/app.js" {
			if !strings.Contains(csp, "script-src 'self';") {
				t.Fatalf("%s: script-src must be 'self' only: %q", c.path, csp)
			}
		}
	}
}

// The UI page must not depend on inline scripts, otherwise the CSP breaks it.
func TestHardening_UIHasNoInlineScript(t *testing.T) {
	b, err := webFS.ReadFile("web/index.html")
	if err != nil {
		t.Fatal(err)
	}
	html := strings.ToLower(string(b))
	if strings.Count(html, "<script") != strings.Count(html, "<script src=") {
		t.Fatal("index.html contains an inline <script>; CSP script-src 'self' would block it")
	}
	for _, attr := range []string{" onclick=", " onload=", " onerror=", " onchange=", "javascript:"} {
		if strings.Contains(html, attr) {
			t.Fatalf("index.html uses inline handler %q", attr)
		}
	}
}

func TestHardening_NullOriginRefused(t *testing.T) {
	app := startTestApp(t)
	base := fmt.Sprintf("http://127.0.0.1:%d", app.Port())
	for _, origin := range []string{"null", "file://", "http://evil.example"} {
		req, _ := http.NewRequest("POST", base+"/api/settings", strings.NewReader("{}"))
		req.Host = fmt.Sprintf("127.0.0.1:%d", app.Port())
		req.Header.Set("X-AD", "1")
		req.Header.Set("Origin", origin)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		if resp.StatusCode != 403 {
			t.Fatalf("Origin %q: want 403, got %d", origin, resp.StatusCode)
		}
	}
	// Our own origin keeps working.
	req, _ := http.NewRequest("POST", base+"/api/settings", strings.NewReader("{}"))
	req.Host = fmt.Sprintf("127.0.0.1:%d", app.Port())
	req.Header.Set("X-AD", "1")
	req.Header.Set("Origin", "http://"+req.Host)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode == 403 {
		t.Fatalf("own origin must be accepted, got 403")
	}
}

func TestHardening_InlineOnlyForSafeMedia(t *testing.T) {
	app := startTestApp(t)
	base := fmt.Sprintf("http://127.0.0.1:%d", app.Port())
	guestHost := "192.168.1.50:1"
	const gid = "0123456789abcdef"
	app.mu.Lock()
	key := app.cfg.GuestKey
	app.mu.Unlock()
	dir := t.TempDir()
	files := map[string]string{ // name -> expected inline Content-Type ("" = must be a download)
		"evil.html":  "",
		"evil.HTM":   "",
		"evil.svg":   "",
		"evil.xhtml": "",
		"evil.js":    "",
		"evil.mjs":   "",
		"doc.pdf":    "",
		"note.txt":   "",
		"noext":      "",
		"photo.JPG":  "image/jpeg",
		"pic.png":    "image/png",
		"clip.mp4":   "video/mp4",
		"song.mp3":   "audio/mpeg",
	}
	ids := map[string]string{}
	i := 0
	for name := range files {
		i++
		p := filepath.Join(dir, fmt.Sprintf("f%d", i))
		if err := os.WriteFile(p, []byte("<html><scr"+"ipt>alert(1)<"+"/scr"+"ipt></html>"), 0o644); err != nil {
			t.Fatal(err)
		}
		id := fmt.Sprintf("item%d", i)
		app.mu.Lock()
		app.inbox[id] = &InboxItem{ID: id, To: gid, Name: name, Path: p, Size: 38, Created: time.Now()}
		app.mu.Unlock()
		ids[name] = id
	}
	cl := noRedirectClient()
	cookies := []*http.Cookie{{Name: "ad_k", Value: key}, {Name: "ad_c", Value: gid}}
	for name, want := range files {
		id := ids[name]
		for _, inline := range []bool{true, false} {
			u := base + "/api/inbox/file?id=" + id
			if inline {
				u += "&inline=1"
			}
			resp := getWith(t, cl, u, guestHost, cookies...)
			if resp.StatusCode != 200 {
				t.Fatalf("%s: status %d", name, resp.StatusCode)
			}
			cd, ct := resp.Header.Get("Content-Disposition"), resp.Header.Get("Content-Type")
			if resp.Header.Get("X-Content-Type-Options") != "nosniff" {
				t.Fatalf("%s: nosniff missing", name)
			}
			if !strings.Contains(resp.Header.Get("Content-Security-Policy"), "default-src 'none'") {
				t.Fatalf("%s: file CSP missing: %q", name, resp.Header.Get("Content-Security-Policy"))
			}
			if inline && want != "" {
				if !strings.HasPrefix(cd, "inline;") || ct != want {
					t.Fatalf("%s inline: got %q / %q, want inline / %q", name, cd, ct, want)
				}
				continue
			}
			if !strings.HasPrefix(cd, "attachment;") || ct != "application/octet-stream" {
				t.Fatalf("%s (inline=%v): got %q / %q, want attachment / application/octet-stream", name, inline, cd, ct)
			}
		}
	}
}

func TestHardening_InlineMIMEAllowlist(t *testing.T) {
	for _, bad := range []string{"a.html", "a.htm", "a.svg", "a.svgz", "a.xhtml", "a.xml", "a.js", "a.css", "a.pdf", "a.txt", "a.swf", "a"} {
		if ct, ok := inlineMIME(bad); ok {
			t.Fatalf("%s must not be inline (got %s)", bad, ct)
		}
	}
	for _, ct := range inlineMIMETypes {
		if !(strings.HasPrefix(ct, "image/") || strings.HasPrefix(ct, "video/") || strings.HasPrefix(ct, "audio/")) || strings.Contains(ct, "svg") {
			t.Fatalf("unsafe inline type in allowlist: %s", ct)
		}
	}
}

func TestHardening_SecretEqual(t *testing.T) {
	if !secretEqual("abcdef0123456789", "abcdef0123456789") {
		t.Fatal("equal secrets must match")
	}
	for _, b := range []string{"", "abcdef012345678", "abcdef0123456788", "abcdef01234567890"} {
		if secretEqual("abcdef0123456789", b) {
			t.Fatalf("secret %q must not match", b)
		}
	}
	// peerOfferFor must refuse a wrong transfer secret.
	a := newApp()
	a.offers["o1"] = &Offer{ID: "o1", Secret: "s3cr3t-s3cr3t-s3", SenderKey: "k"}
	r := httptest.NewRequest("GET", "/peer/status?id=o1&secret=wrong", nil)
	if a.peerOfferFor(r) != nil {
		t.Fatal("wrong secret accepted")
	}
	r = httptest.NewRequest("GET", "/peer/status?id=o1&secret=s3cr3t-s3cr3t-s3", nil)
	if a.peerOfferFor(r) != nil {
		t.Fatal("request without the sender's TLS identity accepted")
	}
}

func TestHardening_GuestCookieAndRateLimit(t *testing.T) {
	app := startTestApp(t)
	base := fmt.Sprintf("http://127.0.0.1:%d", app.Port())
	guestHost := "192.168.1.50:1"
	app.mu.Lock()
	key := app.cfg.GuestKey
	app.mu.Unlock()
	cl := noRedirectClient()

	// A valid QR link sets a short-lived, HttpOnly, SameSite=Strict cookie.
	resp := getWith(t, cl, base+"/?k="+key, guestHost)
	if resp.StatusCode != http.StatusFound {
		t.Fatalf("valid key: want 302, got %d", resp.StatusCode)
	}
	var ck *http.Cookie
	for _, c := range resp.Cookies() {
		if c.Name == "ad_k" {
			ck = c
		}
	}
	if ck == nil || !ck.HttpOnly || ck.SameSite != http.SameSiteStrictMode || ck.MaxAge <= 0 || ck.MaxAge > 24*3600 {
		t.Fatalf("bad ad_k cookie: %+v", ck)
	}
	if resp := getWith(t, cl, base+"/api/state", guestHost, &http.Cookie{Name: "ad_k", Value: key}); resp.StatusCode != 200 {
		t.Fatalf("guest with key: want 200, got %d", resp.StatusCode)
	}

	// A wrong key is refused and the stale cookie is cleared.
	resp = getWith(t, cl, base+"/api/state", guestHost, &http.Cookie{Name: "ad_k", Value: "wrongwrongwrong0"})
	if resp.StatusCode != 401 {
		t.Fatalf("wrong key: want 401, got %d", resp.StatusCode)
	}
	cleared := false
	for _, c := range resp.Cookies() {
		if c.Name == "ad_k" && c.MaxAge < 0 {
			cleared = true
		}
	}
	if !cleared {
		t.Fatal("wrong ad_k cookie was not cleared")
	}
	// Wrong ?k= links count as guesses too.
	for i := 1; i < guestMaxFails-1; i++ {
		getWith(t, cl, base+"/api/state", guestHost, &http.Cookie{Name: "ad_k", Value: fmt.Sprintf("guess%011d", i)})
	}
	getWith(t, cl, base+"/?k=badbadbadbadbad0", guestHost)

	// Now the IP is blocked: even the right key gets 429 for a while.
	if resp := getWith(t, cl, base+"/api/state", guestHost, &http.Cookie{Name: "ad_k", Value: key}); resp.StatusCode != 429 {
		t.Fatalf("after %d wrong keys: want 429, got %d", guestMaxFails, resp.StatusCode)
	}
	if resp := getWith(t, cl, base+"/?k="+key, guestHost); resp.StatusCode != 429 {
		t.Fatalf("blocked QR link: want 429, got %d", resp.StatusCode)
	}
	// The owner on this device is never locked out.
	if resp := getWith(t, cl, base+"/api/state", fmt.Sprintf("127.0.0.1:%d", app.Port())); resp.StatusCode != 200 {
		t.Fatalf("owner must not be rate limited, got %d", resp.StatusCode)
	}
	// After the block expires the guest can join again.
	app.mu.Lock()
	for _, f := range app.guestFails {
		f.until = time.Now().Add(-time.Second)
	}
	app.mu.Unlock()
	if resp := getWith(t, cl, base+"/api/state", guestHost, &http.Cookie{Name: "ad_k", Value: key}); resp.StatusCode != 200 {
		t.Fatalf("after block expiry: want 200, got %d", resp.StatusCode)
	}
}
