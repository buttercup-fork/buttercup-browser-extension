import test from "node:test";
import assert from "node:assert/strict";
import { domainIsDisabled } from "../source/tab/library/disabledDomains.ts";
import { disabledDomainForLoginURL, extractDomain } from "../source/shared/library/domain.ts";

// "Disable" on the save dialog stores disabledDomainForLoginURL(capture URL); the next prompt is
// checked with domainIsDisabled(list, extractDomain(page URL)). The prompt only shows on the
// capture's own origin (a content script reads only its origin's capture, B-742), so both URLs
// share a host and port. Is that prompt suppressed? (B-781)
function promptSuppressedAfterDisable(loginURL, promptURL) {
    const stored = disabledDomainForLoginURL(loginURL);
    const disabledDomains = stored ? [stored] : [];
    return domainIsDisabled(disabledDomains, extractDomain(promptURL));
}

test("B-781: a disabled site on a port stays disabled", () => {
    assert.equal(
        promptSuppressedAfterDisable("https://intranet.example:8443/login", "https://intranet.example:8443/home"),
        true
    );
    assert.equal(promptSuppressedAfterDisable("http://localhost:3000/login", "http://localhost:3000/"), true);
});

test("B-781: a site on the default port stays disabled (control)", () => {
    assert.equal(promptSuppressedAfterDisable("https://example.com/login", "https://example.com/home"), true);
});

test("B-781: disabling covers the whole site, so every host of one sign-in stays quiet", () => {
    // Password page on one host, the prompt that came back was on the SSO step's host
    assert.equal(disabledDomainForLoginURL("https://login.example.com/x/login"), "example.com");
    assert.equal(promptSuppressedAfterDisable("https://login.example.com/x/login", "https://login.example.com/"), true);
    const stored = disabledDomainForLoginURL("https://login.example.com/x/login");
    assert.equal(domainIsDisabled([stored], extractDomain("https://eu.auth.example.com/spInitiated")), true);
    assert.equal(domainIsDisabled([stored], "example.com"), true);
});

test("B-781: the stored domain is the registrable domain, lower case, no port or path", () => {
    assert.equal(disabledDomainForLoginURL("https://login.example.co.uk:8443/a?b=1"), "example.co.uk");
    assert.equal(disabledDomainForLoginURL("HTTPS://Login.Example.COM/"), "example.com");
    assert.equal(disabledDomainForLoginURL("https://example.com"), "example.com");
});

test("B-781: sites that only share a hosting suffix are not disabled together", () => {
    assert.equal(disabledDomainForLoginURL("https://alice.github.io/login"), "alice.github.io");
    assert.equal(
        domainIsDisabled([disabledDomainForLoginURL("https://alice.github.io/login")], "bob.github.io"),
        false
    );
    assert.equal(domainIsDisabled([disabledDomainForLoginURL("https://example.com/login")], "notexample.com"), false);
});

test("B-781: hosts outside the public suffix list are stored as they are", () => {
    assert.equal(disabledDomainForLoginURL("http://localhost:3000/login"), "localhost");
    assert.equal(disabledDomainForLoginURL("https://192.168.1.10:8443/login"), "192.168.1.10");
    assert.equal(disabledDomainForLoginURL("https://intranet.example:8443/login"), "intranet.example");
});

test("B-781: no domain is stored for a page that is not http(s)", () => {
    assert.equal(disabledDomainForLoginURL("file:///C:/login.html"), null);
    assert.equal(disabledDomainForLoginURL("about:blank"), null);
    assert.equal(disabledDomainForLoginURL(""), null);
});

test("B-781: an entry stored with a port before the fix still disables its host", () => {
    assert.equal(domainIsDisabled(["intranet.example:8443"], "intranet.example"), true);
    assert.equal(domainIsDisabled(["intranet.example:8443"], "evil-intranet.example"), false);
});

test("B-781: disabling a site on a port does not turn the prompt off elsewhere (control)", () => {
    assert.equal(promptSuppressedAfterDisable("https://intranet.example:8443/login", "https://other.example/"), false);
    assert.equal(domainIsDisabled(["intranet.example"], "other.example"), false);
});

test("domainIsDisabled: the domain and its subdomains (positive control)", () => {
    assert.equal(domainIsDisabled(["example.com"], "example.com"), true);
    assert.equal(domainIsDisabled(["example.com"], "login.example.com"), true);
    assert.equal(domainIsDisabled(["example.com"], "a.b.example.com"), true);
    assert.equal(domainIsDisabled(["other.org", "example.com"], "example.com"), true);
});

test("domainIsDisabled: ignores letter case", () => {
    assert.equal(domainIsDisabled(["Example.COM"], "login.example.com"), true);
});

test("domainIsDisabled: a host that only ends with the same letters is not disabled (B-601)", () => {
    assert.equal(domainIsDisabled(["example.com"], "evil-example.com"), false);
    assert.equal(domainIsDisabled(["example.com"], "notexample.com"), false);
});

test("domainIsDisabled: a disabled entry one character longer than the host does not match (B-601)", () => {
    // indexOf gives -1, and -1 equalled the length difference
    assert.equal(domainIsDisabled(["xexample.com"], "example.com"), false);
    assert.equal(domainIsDisabled(["bank.example"], "ank.example"), false);
});

test("domainIsDisabled: a parent domain is not disabled by its subdomain", () => {
    assert.equal(domainIsDisabled(["login.example.com"], "example.com"), false);
    assert.equal(domainIsDisabled(["login.example.com"], "mail.example.com"), false);
});

test("domainIsDisabled: an empty list or an empty entry disables nothing", () => {
    assert.equal(domainIsDisabled([], "example.com"), false);
    assert.equal(domainIsDisabled([""], "example.com"), false);
});
