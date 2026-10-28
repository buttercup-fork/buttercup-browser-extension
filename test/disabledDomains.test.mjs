import test from "node:test";
import assert from "node:assert/strict";
import { domainIsDisabled } from "../source/tab/library/disabledDomains.ts";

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
