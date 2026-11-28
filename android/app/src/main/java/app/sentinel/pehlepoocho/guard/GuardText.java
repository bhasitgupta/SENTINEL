package app.sentinel.pehlepoocho.guard;

import java.util.List;

/**
 * Text for native notifications and the call warning, which show while the app UI is closed and
 * so cannot use lib/i18n/strings.ts. Keep in step with the guard strings there.
 */
public final class GuardText {

  private GuardText() {}

  private static String pick(String lang, String hi, String hinglish, String en) {
    if ("hi".equals(lang)) return hi;
    if ("en".equals(lang)) return en;
    return hinglish;
  }

  public static String channelName(String lang) {
    return pick(lang, "धोखाधड़ी चेतावनी", "Dhokha chetavani", "Fraud alerts");
  }

  public static String smsTitle(String lang, boolean high) {
    return high
        ? pick(lang, "⚠️ धोखे वाला मैसेज", "⚠️ Dhokhe wala message", "⚠️ Fraud message")
        : pick(lang, "⚠️ शक वाला मैसेज", "⚠️ Shak wala message", "⚠️ Suspicious message");
  }

  public static String smsBody(String lang, String from, List<String> reasons) {
    String why = reasonText(lang, reasons);
    return pick(
        lang,
        from + " से: " + why + " जवाब न दें, लिंक न खोलें। जांचने के लिए दबाएं।",
        from + " se: " + why + " Jawab na dein, link na kholein. Jaanchne ke liye dabaiye.",
        "From " + from + ": " + why + " Don't reply or open links. Tap to check.");
  }

  public static String callTitle(String lang) {
    return pick(lang, "अनजान कॉल: सावधान रहिए", "Anjaan call: saavdhaan rahiye", "Unknown caller: be careful");
  }

  public static String callBody(String lang, List<String> reasons) {
    String extra = "";
    if (reasons.contains("international")) extra = pick(lang, " विदेशी नंबर है।", " Videshi number hai.", " This is an international number.");
    else if (reasons.contains("telemarketer")) extra = pick(lang, " यह 140 वाला मार्केटिंग नंबर है।", " Yeh 140 wala marketing number hai.", " This is a 140 telemarketing number.");
    else if (reasons.contains("hidden")) extra = pick(lang, " नंबर छिपा हुआ है।", " Number chhupa hua hai.", " The number is hidden.");
    return pick(
            lang,
            "OTP, PIN या पैसे कभी न दें। पुलिस या बैंक फ़ोन पर पैसे नहीं मांगते।",
            "OTP, PIN ya paise kabhi na dein. Police ya bank phone par paise nahi maangte.",
            "Never share an OTP or PIN, or send money. Police and banks never ask on a call.")
        + extra;
  }

  public static String openApp(String lang) {
    return pick(lang, "Sentinel से पूछें", "Sentinel se poochiye", "Ask Sentinel");
  }

  public static String dismiss(String lang) {
    return pick(lang, "ठीक है", "Theek hai", "OK");
  }

  /** One short reason sentence for the strongest signal. */
  public static String reasonText(String lang, List<String> reasons) {
    if (reasons.contains("otp_ask") || reasons.contains("pin_ask"))
      return pick(lang, "OTP/PIN मांगा गया है।", "OTP/PIN maanga gaya hai.", "It asks for your OTP or PIN.");
    if (reasons.contains("remote_app"))
      return pick(lang, "स्क्रीन शेयर ऐप डलवाना चाहता है।", "Screen share app dalwana chahta hai.", "It asks you to install a screen-sharing app.");
    if (reasons.contains("arrest_threat"))
      return pick(lang, "गिरफ़्तारी की धमकी है।", "Giraftari ki dhamki hai.", "It threatens arrest.");
    if (reasons.contains("apk_link"))
      return pick(lang, "अनजान ऐप (APK) भेजा है।", "Anjaan app (APK) bheja hai.", "It sends an unknown app (APK).");
    if (reasons.contains("money_ask") || reasons.contains("lottery"))
      return pick(lang, "पैसे मांगे जा रहे हैं।", "Paise maange ja rahe hain.", "It asks for money.");
    if (reasons.contains("account_block") || reasons.contains("kyc"))
      return pick(lang, "खाता बंद होने का डर दिखाया है।", "Khata band hone ka darr dikhaya hai.", "It threatens to block your account.");
    if (reasons.contains("electricity"))
      return pick(lang, "बिजली काटने की धमकी है।", "Bijli kaatne ki dhamki hai.", "It threatens to cut your electricity.");
    return pick(lang, "यह धोखा हो सकता है।", "Yeh dhokha ho sakta hai.", "This may be a scam.");
  }
}
