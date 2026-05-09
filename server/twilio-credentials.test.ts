import { describe, it, expect } from "vitest";

describe("Twilio Credentials Validation", () => {
  it("TWILIO_ACCOUNT_SID should be set and start with AC", () => {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    expect(sid).toBeDefined();
    expect(sid).toBeTruthy();
    expect(sid!.startsWith("AC")).toBe(true);
  });

  it("TWILIO_AUTH_TOKEN should be set and not empty", () => {
    const token = process.env.TWILIO_AUTH_TOKEN;
    expect(token).toBeDefined();
    expect(token).toBeTruthy();
    expect(token!.length).toBeGreaterThan(10);
  });

  it("TWILIO_PHONE_NUMBER should be set and in E.164 format", () => {
    const phone = process.env.TWILIO_PHONE_NUMBER;
    expect(phone).toBeDefined();
    expect(phone).toBeTruthy();
    expect(phone!.startsWith("+")).toBe(true);
    expect(phone!.startsWith("+41")).toBe(true);
  });

  it("TWILIO_WHATSAPP_NUMBER should be set and in E.164 format", () => {
    const wa = process.env.TWILIO_WHATSAPP_NUMBER;
    expect(wa).toBeDefined();
    expect(wa).toBeTruthy();
    expect(wa!.startsWith("+")).toBe(true);
    expect(wa!.startsWith("+41")).toBe(true);
  });

  it("Twilio API should accept the credentials (lightweight account fetch)", async () => {
    const sid = process.env.TWILIO_ACCOUNT_SID!;
    const token = process.env.TWILIO_AUTH_TOKEN!;

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}.json`,
      {
        headers: {
          Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"),
        },
      }
    );

    // 200 = credentials valid, 401 = invalid
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.sid).toBe(sid);
    expect(data.status).toBe("active");
  }, 15000);
});
