import { describe, expect, it } from "vitest";
import { cleanSourceUrl, isPublicAddress, xPostId } from "./sources";
describe("source import boundaries", () => {
  it.each(["127.0.0.1", "10.0.0.1", "172.16.1.1", "192.168.0.1", "169.254.169.254", "::1", "fc00::1", "::ffff:127.0.0.1", "100.64.0.1"])("blocks private or reserved address %s", a => expect(isPublicAddress(a)).toBe(false));
  it("allows public addresses", () => { expect(isPublicAddress("8.8.8.8")).toBe(true); expect(isPublicAddress("2606:4700:4700::1111")).toBe(true); });
  it.each(["http://example.com", "https://user:pass@example.com", "https://localhost", "https://server.internal", "https://example.com:8080"])("rejects unsafe URL %s", u => expect(() => cleanSourceUrl(u)).toThrow());
  it("recognizes both X and Twitter post URLs", () => { expect(xPostId(new URL("https://x.com/user/status/12345"))).toBe("12345"); expect(xPostId(new URL("https://twitter.com/user/status/12345"))).toBe("12345"); expect(xPostId(new URL("https://x.com.evil.example/user/status/12345"))).toBeUndefined(); });
});
