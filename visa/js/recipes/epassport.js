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
    loginUrl: 'https://www.epassport.gov.bd/authorization/login',
    /* "Directly to online application" on the landing page is wired with JS the WebView never follows;
       this is where it actually goes (checked: /authorization/enter-email redirects here). */
    startUrl: 'https://www.epassport.gov.bd/onboarding',
    desktop: true,
    country: 'South Korea',
    mission: 'Seoul',
    goal: 'New Bangladesh e-Passport application from South Korea (Bangladesh Mission SEOUL) up to the final submit. Fill boxes with "do":"text" keys (name, sur, giv, father, mother, spouse, dob, mob, email, nid, brc, pno, addr_bd, addr_kr) and drop-downs with "do":"choose"; unknown box = "unknown". Press Save and continue / Continue after each part. Never type card details; never pick a Bangladesh office.',
    /* sure steps for pages the app knows; the AI only does what is left */
    plans: {
      /* the landing page's "Directly to online application" is a real <a href="./onboarding"> … but if the
         AI is asked about this page it stalls, so the app clicks it itself, every time. */
      /* the real landing page's "Directly to online application" is a div whose click does not move the
         page (Claude checked on the live site), while the address it points at works — so go there. */
      '/landing': [{ goto: '_startUrl' }],
      '/onboarding': [{ radio: '^\\s*No\\b' }, { choose: 'country', value: 'KOREA, REPUBLIC OF' }, { choose: 'mission', value: 'SEOUL' }, { click: '^Continue$' }],
      '/authorization/enter-email': [{ text: 'e-?mail', key: 'email' }, { click: '^Continue$' }],
      /* the app makes the account itself — it does not stop to ask (owner: "সাইন আপ করতে হবে সেই ভাবে আগাও") */
      '/authorization/sign-up': [{ form: true }],
      'passport-type': [{ form: true }],
      'personal-information': [{ form: true }],
      'address': [{ form: true }],
      'previous-passport': [{ form: true }],
      'parental-information': [{ form: true }],
      'spouse-information': [{ form: true }],
      'emergency-contact': [{ form: true }],
      'image-verification': [{ radio: 'will be present' }]
    },
    /* one short line for the page the app is on (matched against the page address), put BEFORE the goal */
    hints: {
      '/onboarding': 'PAGE HINT: choose radio "No" (not applying from Bangladesh), country = "KOREA, REPUBLIC OF" (never the DEMOCRATIC one), mission = "SEOUL", then click Continue.',
      '/authorization/enter-email': 'PAGE HINT: type the e-mail with key email, then click Continue (the person ticks the "I am human" box).',
      '/authorization/sign-up': 'PAGE HINT: account form. Full name = key name, Given name = key giv, Surname = key sur, Mobile number = key mob, contact code = "KOREA, REPUBLIC OF". The app fills the passwords. Then click Create Account.',
      '/authorization/login': 'PAGE HINT: sign-in page; the app fills e-mail and password itself, then click Sign In.',
      '/authorization/registration-confirm': 'PAGE HINT: account made, the activation link was sent to the e-mail; answer wait_user.',
      '/home': 'PAGE HINT: signed in. Open the new application form (Apply / New application / Continue the draft application).',
      '/applications': 'PAGE HINT: signed in. Open the new application form or continue the draft one.',
      'passport-type': 'PAGE HINT: Passport type = Ordinary, then Save and continue.',
      'personal-information': 'PAGE HINT: personal data. Full name = name, Given name = giv, Surname = sur, Date of birth = dob, Country of birth = BANGLADESH, Citizenship = By birth. Gender, religion, district of birth: choose from the drop-down (unknown if not sure). Save and continue.',
      'address': 'PAGE HINT: permanent address in Bangladesh (addr_bd) and present address in South Korea (addr_kr); do not tick "present address is the same". Save and continue.',
      'previous-passport': 'PAGE HINT: ID documents. NID number = key nid (or birth register no = brc); previous passport number = key pno only if a value exists, else choose that there is no previous passport. Save and continue.',
      'parental-information': 'PAGE HINT: father name = key father, mother name = key mother; parents NID: unknown. Save and continue.',
      'spouse-information': 'PAGE HINT: marital status from the drop-down (unknown if not sure); spouse name = key spouse. Save and continue.',
      'emergency-contact': 'PAGE HINT: emergency contact details are not in the app: answer unknown so the person is asked. Save and continue.',
      'passport-options': 'PAGE HINT: choose 48 pages and 10 years validity unless already chosen. Save and continue.',
      'delivery-options': 'PAGE HINT: Regular delivery, earliest appointment. Save and continue.',
      'image-verification': 'PAGE HINT: choose "I will be present in BM for enrollment process". Save and continue.',
      'supporting-documents': 'PAGE HINT: skip optional documents. Save and continue.',
      'travel-information': 'PAGE HINT: travel information is optional: Save and continue.',
      'identifier-person': 'PAGE HINT: identifier person: choose Not applicable if offered. Save and continue.',
      'summary': 'PAGE HINT: overview page. Click the final Submit button with "final":true (the phone asks the person first).',
      'details': 'PAGE HINT: application submitted. Payment option: choose offline / pay at the Bangladesh Mission; never a card. Then click "Download Application Form for Printing", then "Print Summary", then answer done.'
    }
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
