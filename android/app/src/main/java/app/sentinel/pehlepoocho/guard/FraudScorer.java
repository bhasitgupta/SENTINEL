package app.sentinel.pehlepoocho.guard;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * On-device fraud check for SMS text and caller numbers. Pure Java (no Android APIs) so it runs
 * inside the SMS receiver and in unit tests. Message text never leaves the phone.
 *
 * Mirrors the web rule engine (lib/scam/rules.ts) but is tuned for SMS: normal bank OTP and
 * debit/credit alerts are not flagged; requests to share an OTP or pay money are.
 */
public final class FraudScorer {

  public static final String HIGH = "high";
  public static final String MEDIUM = "medium";
  public static final String NONE = "none";

  /** Result of scoring one message. Reasons are stable codes the app translates. */
  public static final class Result {
    public final String level;
    public final int score;
    public final List<String> reasons;

    Result(String level, int score, List<String> reasons) {
      this.level = level;
      this.score = score;
      this.reasons = Collections.unmodifiableList(reasons);
    }

    public boolean isFlagged() {
      return !NONE.equals(level);
    }
  }

  private static final class Rule {
    final String code;
    final int weight;
    final Pattern pattern;

    Rule(String code, int weight, String regex) {
      this.code = code;
      this.weight = weight;
      this.pattern = Pattern.compile(regex, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.UNICODE_CHARACTER_CLASS);
    }
  }

  private static final String ASK = "(share|tell|send|forward|give|read out|bata|batao|bataiye|bata do|bhej|bhejo|de do|dijiye|daal|daalo|enter)";

  private static final Rule[] RULES = {
    // Weight 3: a scam on its own.
    new Rule("otp_ask", 3, ASK + ".{0,30}\\b(otp|one time password|verification code)\\b|\\b(otp|one time password|verification code)\\b.{0,30}" + ASK),
    new Rule("pin_ask", 3, "\\b(upi pin|atm pin|mpin|cvv|net ?banking password)\\b.{0,30}" + ASK + "|" + ASK + ".{0,30}\\b(upi pin|atm pin|mpin|cvv)\\b"),
    new Rule("remote_app", 3, "any ?desk|team ?viewer|quick ?support|rust ?desk|screen ?shar(e|ing)"),
    new Rule("arrest_threat", 3, "digital arrest|arrest warrant|money laundering|narcotics|\\bcbi\\b|\\bed officer|gir(a|af)tar|गिरफ्तार|गिरफ़्तार"),
    new Rule("apk_link", 3, "\\.apk\\b"),
    // Weight 2: strong scam signal.
    new Rule("account_block", 2, "\\b(account|a/c|khata|खाता|card|sim|wallet)\\b.{0,40}(block|suspend|band|बंद|deactivat|freez|expir|closed)"),
    new Rule("kyc", 2, "\\bkyc\\b|केवाईसी|pan (card )?(update|link)|aadhaa?r (update|link)"),
    new Rule("lottery", 2, "lottery|lucky draw|you (have )?won|jackpot|\\bkbc\\b|inaam|इनाम|लॉटरी"),
    new Rule("refund", 2, "\\brefund\\b|cashback.{0,30}(claim|pending|credit)|reward points?.{0,20}(expir|redeem)"),
    new Rule("job_task", 2, "(part ?time|work from home|ghar baithe|daily (income|earning)).{0,60}(job|task|earn|kamai|like|review|rating)|task based"),
    new Rule("investment", 2, "guaranteed (return|profit)|double (your )?money|paisa double|trading (group|tips)|crypto.{0,20}profit"),
    new Rule("electricity", 2, "(electricity|bijli|बिजली|power supply).{0,40}(cut|disconnect|kat|कट|band)"),
    new Rule("money_ask", 2, ASK.replace(")", "|pay|transfer|deposit|jama|bharo|bhar do)") + ".{0,30}(money|paise|paisa|पैसे|rs\\.?|₹|rupees|amount|fee|charge|\\d{3,})|(₹|rs\\.?) ?\\d[\\d,]*.{0,30}(pay|send|bhejo|jama|fee|charge)"),
    new Rule("courier", 2, "(courier|parcel|fedex|dhl|customs).{0,40}(seized|held|drugs|illegal|pay|fee|charge)"),
    // Weight 1: supporting signals only.
    new Rule("link", 1, "https?://|www\\.|bit\\.ly|tinyurl|wa\\.me/"),
    new Rule("urgency", 1, "urgent|immediately|within \\d+ ?(hours|hrs|minutes|mins)|\\btoday\\b|aaj hi|turant|तुरंत|last (chance|day)|abhi ke abhi"),
  };

  /** A real bank OTP message: carries a code and tells you NOT to share it. */
  private static final Pattern LEGIT_OTP = Pattern.compile(
      "(do not|don't|dont|never|not to) share|kisi (ko|se) (bhi )?(na|mat)|share na kare|मत बताएं|साझा न|किसी को न",
      Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

  private static final Pattern BANKISH = Pattern.compile(
      "\\b(bank|sbi|hdfc|icici|axis|kotak|pnb|paytm|phonepe|gpay|rbi|kyc)\\b", Pattern.CASE_INSENSITIVE);

  /** Hindi keywords in Devanagari mapped to the Roman forms the rules use (like lib/scam/normalize.ts). */
  private static final String[][] DEVANAGARI = {
    {"ओटीपी", "otp"}, {"ओ टी पी", "otp"}, {"पिन", "pin"}, {"सीवीवी", "cvv"}, {"केवाईसी", "kyc"},
    {"बताइए", "bataiye"}, {"बताएं", "bataiye"}, {"बताएँ", "bataiye"}, {"बताओ", "batao"}, {"बता दो", "bata do"},
    {"बता दें", "bata do"}, {"भेजो", "bhejo"}, {"भेजें", "bhejo"}, {"भेज दो", "bhejo"}, {"भेजिए", "bhejo"},
    {"शेयर", "share"}, {"डालें", "daalo"}, {"डालो", "daalo"}, {"जमा", "jama"},
    {"खाता", "khata"}, {"अकाउंट", "account"}, {"बंद", "band"}, {"ब्लॉक", "block"}, {"पैसे", "paise"},
    {"रुपये", "rupees"}, {"लॉटरी", "lottery"}, {"इनाम", "inaam"}, {"बिजली", "bijli"}, {"कट", "kat"},
    {"तुरंत", "turant"}, {"आज", "aaj"}, {"गिरफ्तार", "giraftar"}, {"गिरफ़्तार", "giraftar"},
    {"पुलिस", "police"}, {"बैंक", "bank"}, {"आधार", "aadhaar"}, {"रिफंड", "refund"}, {"कैशबैक", "cashback"},
  };

  static String normalize(String text) {
    String t = text.toLowerCase(Locale.ROOT);
    for (String[] pair : DEVANAGARI) t = t.replace(pair[0], " " + pair[1] + " ");
    return t.replaceAll("\\s+", " ").trim();
  }

  private FraudScorer() {}

  /**
   * Score an SMS. {@code sender} is the address shown by the phone (a number, or a business
   * header like "VM-HDFCBK"); a personal number pretending to be a bank adds weight.
   */
  public static Result scoreMessage(String text, String sender) {
    if (text == null || text.trim().isEmpty()) return new Result(NONE, 0, new ArrayList<>());
    boolean legitOtp = LEGIT_OTP.matcher(text.toLowerCase(Locale.ROOT)).find();
    String t = normalize(text);

    List<String> reasons = new ArrayList<>();
    int score = 0;
    int maxWeight = 0;
    for (Rule r : RULES) {
      if (legitOtp && (r.code.equals("otp_ask") || r.code.equals("pin_ask"))) continue;
      if (r.pattern.matcher(t).find()) {
        reasons.add(r.code);
        score += r.weight;
        maxWeight = Math.max(maxWeight, r.weight);
      }
    }
    if (isPersonalNumber(sender) && BANKISH.matcher(t).find()) {
      reasons.add("personal_number_bank");
      score += 2;
      maxWeight = Math.max(maxWeight, 2);
    }

    String level;
    if (maxWeight >= 3 || score >= 5) level = HIGH;
    else if (maxWeight == 2) level = MEDIUM;
    else level = NONE;
    return new Result(level, score, reasons);
  }

  /** True for a phone number (not a registered business header such as "AD-SBIINB"). */
  public static boolean isPersonalNumber(String sender) {
    if (sender == null) return false;
    String digits = sender.replaceAll("[\\s()-]", "");
    return digits.matches("\\+?\\d{10,13}");
  }

  /** Should a medium-level message raise a notification? Only from personal numbers. */
  public static boolean shouldNotify(Result r, String sender) {
    if (HIGH.equals(r.level)) return true;
    return MEDIUM.equals(r.level) && isPersonalNumber(sender);
  }

  /**
   * Risk signals for an incoming caller who is not in the contacts. Returns reason codes:
   * "international", "telemarketer", "hidden", always including "unknown_caller".
   */
  public static List<String> callerSignals(String number) {
    List<String> reasons = new ArrayList<>();
    reasons.add("unknown_caller");
    if (number == null || number.trim().isEmpty()) {
      reasons.add("hidden");
      return reasons;
    }
    String n = number.replaceAll("[\\s()-]", "");
    if (n.startsWith("+") && !n.startsWith("+91")) reasons.add("international");
    if (n.startsWith("00")) reasons.add("international");
    if (n.matches("(\\+91|0)?140\\d+")) reasons.add("telemarketer");
    return reasons;
  }

  /** Hide OTPs, account and phone numbers before a snippet is kept on the device. */
  public static String maskDigits(String text, int maxLength) {
    if (text == null) return "";
    String masked = text.replaceAll("\\d{4,}", "••••").replaceAll("\\s+", " ").trim();
    return masked.length() > maxLength ? masked.substring(0, maxLength - 1) + "…" : masked;
  }
}
