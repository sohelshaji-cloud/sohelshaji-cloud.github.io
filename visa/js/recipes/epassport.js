/* রেসিপি: বাংলাদেশ ই-পাসপোর্ট — দক্ষিণ কোরিয়া থেকে (বাংলাদেশ দূতাবাস, সিউল)
   সাইট: epassport.gov.bd (Department of Immigration & Passports, বাংলাদেশ)
   নোট: MRP ৩১ ডিসেম্বর ২০২৬-এ বিশ্বব্যাপী বন্ধ — এখন শুধু e-Passport।
   Each step = one Bengali line the person sees; the app does the site work behind it. */
window.RECIPE_EPASS = {
  id: 'bpass',
  title: 'বাংলাদেশ ই-পাসপোর্ট',
  /* the progress bar on the app's own screen while it works (same keys as track.js) */
  phases: [
    { k: 'open', t: 'পোর্টাল খোলা', bn: 'epassport.gov.bd → সিউল দূতাবাস বাছাই' },
    { k: 'signin', t: 'অ্যাকাউন্ট ও লগইন', bn: 'না থাকলে অ্যাপ নিজে খুলবে' },
    { k: 'verify', t: 'যাচাই', bn: 'ইমেইলের লিংক / রোবট-বাক্স — আপনি' },
    { k: 'form', t: 'ফরম পূরণ', bn: 'নাম, ঠিকানা, NID, পাসপোর্টের ধরন' },
    { k: 'submit', t: 'শেষ জমা', bn: 'আপনার "হ্যাঁ, জমা দিন"-এর পরে' },
    { k: 'fee', t: 'ফি', bn: 'টাকা আপনি নিজে দেবেন' },
    { k: 'done', t: 'শেষ', bn: 'ফর্ম + summary PDF ফোনে' }
  ],
  sub: 'দক্ষিণ কোরিয়া → বাংলাদেশ দূতাবাস, সিউল',
  /* the autopilot reads this; keep it in English */
  flow: {
    site: 'epassport',
    url: 'https://www.epassport.gov.bd/landing',
    desktop: true,
    country: 'South Korea',
    mission: 'Seoul',
    goal: 'On the Bangladesh e-Passport online portal (epassport.gov.bd) make a new e-Passport / re-issue application for a Bangladeshi citizen who lives in South Korea, from start to the final submit. '
      + 'Route: Apply Online -> "Are you applying from Bangladesh?" = No -> Country = South Korea -> Bangladeshi Mission = Seoul (never a Bangladesh office or another mission) -> continue. '
      + 'Account: if there is no account the app is already on the sign-up form and fills e-mail, phone, name and password itself; the person activates it from the e-mail link; then sign in. '
      + 'Application form: go through every section (application type, personal information, present address (South Korea), permanent address (Bangladesh), ID documents (NID or birth registration), parents, spouse, emergency contact, passport options, delivery / appointment). '
      + 'Fill text boxes with "do":"text" and these keys: name, sur, giv, father, mother, spouse, dob, mob, email, nid, brc, pno, addr_bd, addr_kr. Pick dropdowns and radio buttons with "do":"choose" so they match those values. If a box needs a value that no key covers, answer unknown (the phone then asks the person on its own screen). '
      + 'Press "Save and continue / Next" after each section. On the overview page, add "final":true to the click on the final Submit button - the phone asks the person "হ্যাঁ, জমা দিন" before pressing it. '
      + 'Payment: never type card details; if the portal offers paying later, offline, or at the mission, choose that; if it opens a card or wallet page, answer wait_user. '
      + 'After submitting, open the application form and the summary sheet with the barcode and click print / download so the phone saves them as PDF, then answer done.'
  },
  /* what the person sees, step by step */
  steps: [
    'ইমেইল দিয়ে অ্যাকাউন্ট: নতুন অ্যাকাউন্ট খুলুন (আপনার ইমেইলে আসা কোড নিজে বসাবেন)।',
    'সাইন ইন না থাকলে অ্যাপ নিজেই অ্যাকাউন্ট খুলে সাইন ইন করবে — কোড শুধু আপনি বসাবেন।',
    'আবেদনের ধরন বাছুন: নতুন ই-পাসপোর্ট, নাকি পুরনো পাসপোর্ট নবায়ন (Re-Issue)।',
    '"Are you applying from Bangladesh?" → না দিন। Country = South Korea, Mission = Seoul। ⚠️ ভুল মিশন দিলে আবেদন বাতিল হয়।',
    'আপনার তথ্য: NID মিলিয়ে হুবহু লিখুন (দেশে স্থায়ী ঠিকানা + কোরিয়ার বর্তমান ঠিকানা)।',
    'পৃষ্ঠা (৪৮/৬৪), মেয়াদ (৫/১০ বছর) আর ডেলিভারি বাছুন।',
    'ফি: অনলাইন (কার্ড / bKash / Nagad / Rocket) বা A-Challan — টাকা আপনি নিজে দেবেন।',
    'অ্যাপয়েন্টমেন্ট নিন, ফর্ম + summary প্রিন্ট করুন → দূতাবাসে যান (আঙুলের ছাপ, চোখের স্ক্যান, ছবি)।',
    'SMS এলে ডেলিভারি স্লিপ নিয়ে দূতাবাস থেকে পাসপোর্ট নিন।'
  ],
  /* documents the person must have */
  docs: [
    { k: 'nid', bn: 'জাতীয় পরিচয়পত্র (NID)', d: 'আসল লাগবে দূতাবাসে। অথবা ১৭-ডিজিট অনলাইন-ভেরিফায়েবল জন্ম নিবন্ধন (ইংরেজি সংস্করণ)।', need: 'required' },
    { k: 'old', bn: 'পুরনো MRP / ই-পাসপোর্ট', d: 'নবায়ন (Re-Issue) করলে আসল টা লাগবে। মেয়াদ ১ বছরের কম থাকলে সহজে হয়।', need: 'cond' },
    { k: 'prn', bn: 'প্রিন্ট করা আবেদন ফর্ম + summary sheet', d: 'বারকোডসহ। অ্যাপ সেভ করে দেবে; প্রিন্ট করে দূতাবাসে নিন।', need: 'required' },
    { k: 'fee', bn: 'পাসপোর্ট ফি', d: 'অনলাইনে কার্ড/bKash/Nagad/Rocket দিয়ে, বা ব্যাংকে A-Challan। সিউল দূতাবাসের ফি-চার্ট দেখুন।', need: 'required' },
    { k: 'pic', bn: 'ছবি', d: 'দূতাবাসেই তোলা হয় — নিজে আনার দরকার নেই।', need: 'auto' }
  ],
  /* things the app must warn about, in Bengali */
  /* the portal account: the app signs up and signs in itself, the person only does the codes */
  signin: {
    ready: 'সাইন ইন-এর জন্য প্রস্তুত থাকুন — ফোন হাতে নিন। ইমেইলে আসা কোড/লিংক আপনার নিজে বসাতে হবে।',
    steps: [
      'আগে পোর্টালে অ্যাকাউন্ট আছে কি না দেখবে। না থাকলে অ্যাপ নিজেই সাইন আপের ফর্ম ভরে দেবে (নাম, জন্মতারিখ, ইমেইল, ফোন)।',
      'ইমেইলে আসা ভেরিফিকেশন কোড বা লিংক **আপনি নিজে** বসাবেন — এটা কেউ আপনার হয়ে করতে পারে না।',
      'পাসওয়ার্ড অ্যাপ নিজেই বানিয়ে ফোনের Keystore-এ রাখবে। আপনাকে মুখস্থ করতে হবে না, কোথাও দেখা যাবে না।',
      'এরপর অ্যাপ নিজেই লগইন করে আবেদনের ফর্ম ভরতে শুরু করবে।',
      'নিরাপত্তা কোড (보안문자 / captcha) ও OTP সবসময় আপনি নিজে টাইপ করবেন — অ্যাপ কখনো নিজে সমাধান করবে না।'
    ]
  },
  notice: [
    'MRP ৩১ ডিসেম্বর ২০২৬-এ বিশ্বব্যাপী বন্ধ — এখন শুধু ই-পাসপোর্ট হয়।',
    'NID/জন্মনিবন্ধনের সাথে নাম-জন্মতারিখে অমিল থাকলে আবেদন বাতিল হতে পারে — আগে মিলিয়ে নিন।',
    'পরিচয় যাচাই, ফি আর শেষ "জমা" আপনি নিজে করবেন। অ্যাপ জিজ্ঞেস না করে কিছু জমা দেয় না।',
    'সিউল দূতাবাসে নিজে হাজিরা ছাড়া পাসপোর্ট হয় না (বায়োমেট্রিক)।'
  ],
  contact: { t: 'বাংলাদেশ দূতাবাস, সিউল', site: 'https://seoul.mofa.gov.bd/', portal: 'https://www.epassport.gov.bd/' }
};
