import { test } from "node:test";
import assert from "node:assert/strict";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import {
  authorizeUrl,
  challenge,
  decodeFlow,
  encodeFlow,
  issuer,
  newFlow,
  tokenRequestBody,
  verifyIdToken,
} from "./entra.ts";

const s = { tenantId: "11111111-1111-1111-1111-111111111111", clientId: "app-123", clientSecret: "shh" };
const redirect = "https://portal.example/api/auth/entra/callback";

test("PKCE challenge matches the RFC 7636 example", async () => {
  assert.equal(
    await challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
});

test("authorize URL carries code flow, PKCE, state and nonce", async () => {
  const flow = newFlow();
  const url = await authorizeUrl(s, flow, redirect);
  assert.equal(url.origin + url.pathname, `https://login.microsoftonline.com/${s.tenantId}/oauth2/v2.0/authorize`);
  const p = url.searchParams;
  assert.equal(p.get("response_type"), "code");
  assert.equal(p.get("client_id"), s.clientId);
  assert.equal(p.get("redirect_uri"), redirect);
  assert.equal(p.get("state"), flow.state);
  assert.equal(p.get("nonce"), flow.nonce);
  assert.equal(p.get("code_challenge_method"), "S256");
  assert.equal(p.get("code_challenge"), await challenge(flow.verifier));
  assert.equal(p.get("client_secret"), null);
});

test("token request sends the verifier and the secret only in the body", () => {
  const body = tokenRequestBody(s, "the-code", "the-verifier", redirect);
  assert.equal(body.get("grant_type"), "authorization_code");
  assert.equal(body.get("code_verifier"), "the-verifier");
  assert.equal(body.get("client_secret"), "shh");
});

test("flow cookie round-trips and rejects garbage", () => {
  const flow = newFlow();
  assert.deepEqual(decodeFlow(encodeFlow(flow)), flow);
  assert.equal(decodeFlow("not-base64-json"), null);
  assert.equal(decodeFlow(undefined), null);
});

test("id_token: valid passes; wrong nonce, audience, tenant or key fail", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
  const keys = createLocalJWKSet({ keys: [jwk] });
  const sign = (claims: Record<string, unknown>, key = privateKey) =>
    new SignJWT({ tid: s.tenantId, nonce: "n1", oid: "oid-1", preferred_username: "me@contoso.com", name: "Me", ...claims })
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer(issuer(s.tenantId))
      .setAudience((claims.aud as string) ?? s.clientId)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(key);

  assert.deepEqual(await verifyIdToken(await sign({}), s, "n1", keys), {
    oid: "oid-1",
    username: "me@contoso.com",
    name: "Me",
  });
  assert.equal(await verifyIdToken(await sign({}), s, "other-nonce", keys), null);
  assert.equal(await verifyIdToken(await sign({ aud: "someone-else" }), s, "n1", keys), null);
  assert.equal(await verifyIdToken(await sign({ tid: "22222222-2222-2222-2222-222222222222" }), s, "n1", keys), null);
  const other = await generateKeyPair("RS256");
  assert.equal(await verifyIdToken(await sign({}, other.privateKey), s, "n1", keys), null);
});
