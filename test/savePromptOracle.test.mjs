import test from "node:test";
import assert from "node:assert/strict";
import { domainsReferToSameParent, savedLoginIsStored } from "../source/shared/library/domain.ts";

// B-739 part 1: sites sharing only a hosting suffix must not count as the same parent.
test("domainsReferToSameParent: shared private suffixes are not the same parent (B-739)", () => {
    assert.equal(domainsReferToSameParent("attacker.github.io", "victim.github.io"), false);
    assert.equal(domainsReferToSameParent("a.netlify.app", "b.netlify.app"), false);
    assert.equal(domainsReferToSameParent("x.herokuapp.com", "y.herokuapp.com"), false);
});

test("domainsReferToSameParent: subdomains of a real registrable domain still match (positive control)", () => {
    assert.equal(domainsReferToSameParent("login.example.com", "example.com"), true);
    assert.equal(domainsReferToSameParent("www.example.com", "mail.example.com"), true);
    assert.equal(domainsReferToSameParent("example.org", "example.com"), false);
});

// B-739 part 2: the save-prompt match must not depend on the password, or a page learns it.
const entry = { properties: { username: "alice@example.invalid" }, urls: ["http://victim.github.io/login"] };

test("savedLoginIsStored: same decision for a right and a wrong password (oracle closed)", () => {
    const right = savedLoginIsStored(entry, {
        username: "alice@example.invalid",
        url: "http://victim.github.io/login",
        password: "Dummy-1"
    });
    const wrong = savedLoginIsStored(entry, {
        username: "alice@example.invalid",
        url: "http://victim.github.io/login",
        password: "Wrong-1"
    });
    assert.equal(right, wrong);
    assert.equal(right, true);
});

test("savedLoginIsStored: a sibling site under the same suffix is not matched (B-739)", () => {
    assert.equal(
        savedLoginIsStored(entry, {
            username: "alice@example.invalid",
            url: "http://attacker.github.io/login",
            password: "Dummy-1"
        }),
        false
    );
});

test("savedLoginIsStored: a different username is not matched (positive control)", () => {
    assert.equal(
        savedLoginIsStored(entry, {
            username: "bob@example.invalid",
            url: "http://victim.github.io/login",
            password: "Dummy-1"
        }),
        false
    );
});
