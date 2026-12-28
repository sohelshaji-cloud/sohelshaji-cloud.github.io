package com.sohel.autojoma;

/** Bengali meanings for the Korean words and questions the factory pages use. */
public class Bn {
    private static final String[][] Q = {
            {"발열", "জ্বর, সর্দি বা কাশি আছে?"},
            {"감기", "জ্বর, সর্দি বা কাশি আছে?"},
            {"설사", "ডায়রিয়া, বমি বা পেটব্যথা আছে?"},
            {"구토", "ডায়রিয়া, বমি বা পেটব্যথা আছে?"},
            {"상처", "হাতে বা বাহুতে কাটা, পুঁজ বা চর্মরোগ আছে?"},
            {"피부질환", "হাতে বা বাহুতে কাটা, পুঁজ বা চর্মরোগ আছে?"},
            {"위생복", "পোশাক, টুপি, জুতা আর মাস্ক পরিষ্কার?"},
            {"손세척", "হাত ধোয়া হয়েছে, নখ ছোট, নেইলপলিশ নেই?"},
            {"손톱", "হাত ধোয়া হয়েছে, নখ ছোট, নেইলপলিশ নেই?"},
            {"장신구", "গয়না পরা নেই, ফোন বা মানিব্যাগ ভেতরে নেওয়া হচ্ছে না?"},
            {"브레이크", "ব্রেক ঠিকমতো কাজ করছে?"},
            {"경적", "হর্ন আর পেছনে যাওয়ার সতর্ক-শব্দ ঠিক আছে?"},
            {"후진", "হর্ন আর পেছনে যাওয়ার সতর্ক-শব্দ ঠিক আছে?"},
            {"타이어", "টায়ার ঠিক আছে?"},
            {"포크", "ফর্ক আর চেইন ঠিক আছে?"},
            {"체인", "ফর্ক আর চেইন ঠিক আছে?"},
            {"누유", "তেল বা ব্যাটারির লিক নেই?"},
            {"오일", "তেল বা ব্যাটারির লিক নেই?"},
            {"전조등", "সামনের বাতি আর সতর্ক-বাতি ঠিক আছে?"},
            {"경광등", "সামনের বাতি আর সতর্ক-বাতি ঠিক আছে?"},
            {"조향", "স্টিয়ারিং ঠিক আছে?"},
            {"핸들", "স্টিয়ারিং ঠিক আছে?"},
            {"안전벨트", "সিটবেল্ট ঠিক আছে?"},
    };

    private static final String[][] WORDS = {
            {"아니오", "না"}, {"아니요", "না"}, {"예", "হ্যাঁ"}, {"네", "হ্যাঁ"},
            {"양호", "ভালো"}, {"이상", "সমস্যা আছে"}, {"정상", "ঠিক আছে"}, {"불량", "খারাপ"},
            {"있음", "আছে"}, {"없음", "নেই"}, {"적합", "ঠিক"}, {"부적합", "ঠিক না"},
            {"직원 출입 체크리스트 작성", "কর্মীর প্রবেশ চেকলিস্ট লেখা"},
            {"방문자 체크리스트 작성", "অতিথির চেকলিস্ট"},
            {"작성 완료", "লেখা শেষ (জমা)"}, {"점검 완료", "পরীক্ষা শেষ (জমা)"},
            {"제출", "জমা"}, {"저장", "সেভ"}, {"확인", "ঠিক আছে"},
            {"다시 작성", "আবার লেখা"}, {"처음으로", "শুরুর পাতায়"},
            {"지우기", "মুছুন"}, {"재작성", "আবার লেখা"},
            {"다른 지게차 고르기", "অন্য ফর্কলিফট বাছা"},
    };

    /** Bengali meaning of a question, or "" if unknown. */
    public static String question(String ko) {
        if (ko == null) return "";
        for (String[] e : Q) if (ko.contains(e[0])) return e[1];
        return "";
    }

    /** Bengali meaning of a short button label, or "". */
    public static String word(String ko) {
        if (ko == null) return "";
        String k = ko.trim();
        for (String[] e : WORDS) if (k.equals(e[0])) return e[1];
        if (k.matches("지게차\\s*\\d+\\s*호기.*")) return "ফর্কলিফট " + k.replaceAll("\\D+", " ").trim().split(" ")[0] + " নম্বর";
        return "";
    }

    /** "예 (হ্যাঁ)" or just the Korean when unknown. */
    public static String both(String ko) {
        String b = word(ko);
        return b.isEmpty() ? ko : ko + "  (" + b + ")";
    }

    /** The answer a healthy, normal day would have for this question; "" if not sure. */
    public static String normal(String question, java.util.List<String> options) {
        String q = question == null ? "" : question;
        for (String o : options) if (o.equals("양호") || o.equals("정상") || o.equals("적합")) return o;
        boolean symptom = q.contains("증상") || q.contains("상처") || q.contains("질환") || q.contains("있습니까");
        boolean clean = q.contains("입니까") || q.contains("했습니까") || q.contains("없음");
        if (symptom && !clean) { for (String o : options) if (o.startsWith("아니")) return o; }
        if (clean) { for (String o : options) if (o.equals("예") || o.equals("네")) return o; }
        return "";
    }

    /** Remove a leading "1. " so the question reads cleanly. */
    public static String clean(String q) {
        return q == null ? "" : q.replaceFirst("^\\s*\\d+\\s*[.)]\\s*", "");
    }

    private static final char[] BD = {'০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'};

    public static String num(int n) {
        String s = String.valueOf(n);
        StringBuilder b = new StringBuilder();
        for (char c : s.toCharArray()) b.append(c >= '0' && c <= '9' ? BD[c - '0'] : c);
        return b.toString();
    }

    public static String digits(String s) {
        StringBuilder b = new StringBuilder();
        for (char c : String.valueOf(s).toCharArray()) b.append(c >= '0' && c <= '9' ? BD[c - '0'] : c);
        return b.toString();
    }
}
