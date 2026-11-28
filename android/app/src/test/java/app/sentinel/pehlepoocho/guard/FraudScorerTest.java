package app.sentinel.pehlepoocho.guard;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.List;
import org.junit.Test;

public class FraudScorerTest {

  private static String level(String text, String sender) {
    return FraudScorer.scoreMessage(text, sender).level;
  }

  @Test
  public void normalBankOtpIsNotFlagged() {
    assertEquals(FraudScorer.NONE, level("483920 is your OTP for txn of Rs 1,250 at AMAZON. Do not share it with anyone. -HDFC Bank", "VM-HDFCBK"));
    assertEquals(FraudScorer.NONE, level("Your OTP is 551203. Kisi ko bhi na bataye. SBI", "AD-SBIINB"));
  }

  @Test
  public void debitAlertIsNotFlagged() {
    assertEquals(FraudScorer.NONE, level("Rs.500.00 debited from A/c XX1234 on 28-11-26 to VPA shop@upi. Not you? Call 1800", "JD-ICICIT"));
  }

  @Test
  public void askingForOtpIsHigh() {
    FraudScorer.Result r = FraudScorer.scoreMessage("Dear customer your account will be blocked today. Please share the OTP sent to your number with our executive.", "+919876543210");
    assertEquals(FraudScorer.HIGH, r.level);
    assertTrue(r.reasons.contains("otp_ask"));
    assertTrue(r.reasons.contains("account_block"));
  }

  @Test
  public void hindiAndHinglishScamsAreFlagged() {
    assertEquals(FraudScorer.HIGH, level("आपका खाता आज बंद हो जाएगा, केवाईसी अपडेट करें, ओटीपी बताएं: bit.ly/xyz", "+919811111111"));
    assertEquals(FraudScorer.HIGH, level("Aapka KBC lottery 25 lakh ka inaam laga hai, processing fee Rs 5000 jama karo turant", "+919822222222"));
    assertEquals(FraudScorer.HIGH, level("Install AnyDesk so we can process your refund", "+919833333333"));
  }

  @Test
  public void bijliCutIsMedium() {
    FraudScorer.Result r = FraudScorer.scoreMessage("Dear consumer your electricity will be disconnected tonight. Call officer 98xxxxxx", "+919844444444");
    assertEquals(FraudScorer.MEDIUM, r.level);
    assertTrue(FraudScorer.shouldNotify(r, "+919844444444"));
  }

  @Test
  public void promotionsFromBusinessHeadersDoNotNotify() {
    FraudScorer.Result r = FraudScorer.scoreMessage("Get cashback credited on your next order! Claim now www.shop.com", "VM-SHOPCO");
    assertFalse(FraudScorer.shouldNotify(r, "VM-SHOPCO"));
  }

  @Test
  public void personalNumberPretendingToBeBank() {
    FraudScorer.Result r = FraudScorer.scoreMessage("SBI: update your details here", "9876543210");
    assertTrue(r.reasons.contains("personal_number_bank"));
    assertEquals(FraudScorer.MEDIUM, r.level);
  }

  @Test
  public void callerSignals() {
    List<String> intl = FraudScorer.callerSignals("+92 300 1234567");
    assertTrue(intl.contains("unknown_caller"));
    assertTrue(intl.contains("international"));
    assertTrue(FraudScorer.callerSignals("+911401234567").contains("telemarketer"));
    assertTrue(FraudScorer.callerSignals("").contains("hidden"));
    assertFalse(FraudScorer.callerSignals("+919812345678").contains("international"));
  }

  @Test
  public void masksNumbers() {
    assertEquals("OTP •••• for a/c ••••", FraudScorer.maskDigits("OTP 483920 for a/c 12345678", 80));
  }
}
