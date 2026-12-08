/* রেসিপি: E-9/E-10/H-2 → E-7-4 (숙련기능인력) 체류자격 변경
   Each document: k=key, ko=Korean name (also used for file names), bn=Bengali name, w=who provides
   (me=applicant, app=the app fetches it online (person only does 본인인증), boss=current employer, auto=the app makes it),
   need=required|cond (conditional), d=Bengali hint, ai=what the AI should check. */
window.RECIPE_E74 = {
  id: 'e74',
  title: 'E-9 → E-7-4 (숙련기능인력)',
  /* how the autopilot finds the application on HiKorea: menu texts tried in order (closest to the goal first) */
  flow: {
    goal: 'Open the 전자민원 (e-civil) application form for 체류자격 변경허가 (change of status of stay) to E-7-4 숙련기능인력.',
    nav: ['체류자격\\s*변경\\s*허가', '전자\\s*민원', '민원\\s*신청'],
    /* checked on the real site (Dec 2026): E-7-4 change works only on the PC version of HiKorea */
    desktop: true,
    loginUrl: 'https://www.hikorea.go.kr/memb/MembLoginR.pt',
    startUrl: 'https://www.hikorea.go.kr/cvlappl/CvlapplStep1.pt',
    reach: '^/cvlappl/',
    /* HiKorea: E-7-4 applications only on the weekday set by the last digit of the birth year */
    days: { 1: [1, 6], 2: [2, 7], 3: [3, 8], 4: [4, 9], 5: [5, 0] },
    hours: [7, 22]
  },
  docs: [
    { k: 'form', ko: '통합신청서', bn: 'একীভূত আবেদনপত্র', w: 'auto', need: 'required', d: 'ধাপ ৪-এ অ্যাপ সরকারি ফর্ম পূরণ করে নিজেই এখানে রাখবে।' },
    { k: 'pass', ko: '여권 사본', bn: 'পাসপোর্টের ছবির পাতা', w: 'me', need: 'required', d: 'ছবির পাতার পরিষ্কার ছবি, চার কোণা দেখা যায় এমন।', ai: 'passport' },
    { k: 'arc', ko: '외국인등록증 사본(앞·뒤)', bn: 'এলিয়েন রেজিস্ট্রেশন কার্ড (দুই পাশ)', w: 'me', need: 'required', d: 'সামনে আর পেছনে দুটো ছবি।', ai: 'arc' },
    { k: 'photo', ko: '사진', bn: 'ছবি ৩.৫×৪.৫ সেমি', w: 'me', need: 'required', d: 'সাদা পেছন, সামনাসামনি, ৬ মাসের মধ্যে তোলা।', ai: 'photo' },
    { k: 'income', ko: '소득금액증명원', bn: 'আয়ের সনদ (গত ২ বছর)', w: 'app', need: 'required', d: 'অ্যাপ 홈택스 থেকে আনবে। আপনি শুধু পরিচয় যাচাই করবেন।', ai: 'income' },
    { k: 'tax', ko: '납세증명서(본인)', bn: 'নিজের ট্যাক্স বকেয়া নেই সনদ', w: 'app', need: 'required', d: 'অ্যাপ 홈택스 থেকে আনবে। আপনি শুধু পরিচয় যাচাই করবেন।', ai: 'taxclear' },
    { k: 'ko', ko: '한국어능력 입증서류', bn: 'TOPIK ফলাফল বা 사회통합프로그램 সনদ', w: 'app', need: 'cond', d: 'থাকলে দিন। ২০২৬-এর ছাড়ে না থাকলেও আবেদন করা যায় (পয়েন্টের ধাপ দেখুন)।', ai: 'korean' },
    { k: 'cert', ko: '자격증 사본', bn: 'কাজের সনদ বা লাইসেন্স', w: 'me', need: 'cond', d: 'বাড়তি পয়েন্ট দাবি করলে।', ai: 'cert' },
    { k: 'rec', ko: '고용기업 추천서 및 추천자 신분증 사본', bn: 'কোম্পানির সুপারিশপত্র + মালিকের পরিচয়পত্রের কপি', w: 'boss', need: 'required', d: 'এখনকার কোম্পানি দেবে।', ai: 'recommend' },
    { k: 'contract', ko: '표준근로계약서(E-7-4)', bn: 'E-7-4 চাকরির চুক্তি', w: 'boss', need: 'required', d: '২ বছর বা বেশি, বছরে ২,৬০০ মানওন বা বেশি (কৃষি/মাছে ২,৫০০)।', ai: 'contract' },
    { k: 'biz', ko: '사업자등록증 사본', bn: 'কোম্পানির ব্যবসা নিবন্ধন', w: 'boss', need: 'required', d: 'কৃষিতে 농업경영체 등록확인서।', ai: 'bizreg' },
    { k: 'ctax', ko: '납세증명서(회사)', bn: 'কোম্পানির জাতীয় ট্যাক্স সনদ', w: 'boss', need: 'required', d: 'কোম্পানির ট্যাক্স বকেয়া নেই, তার প্রমাণ।', ai: 'taxclear' },
    { k: 'cltax', ko: '지방세 납세증명서(회사)', bn: 'কোম্পানির স্থানীয় ট্যাক্স সনদ', w: 'boss', need: 'required', d: 'স্থানীয় ট্যাক্স বকেয়া নেই, তার প্রমাণ।', ai: 'taxclear' },
    { k: 'insur', ko: '4대보험 사업장 가입자 명부', bn: 'কোম্পানির বীমাভুক্ত কর্মীর তালিকা', w: 'boss', need: 'required', d: 'কোরিয়ান কর্মী কতজন, তা দেখাতে (고용보험 가입자 명부)।', ai: 'insur' },
    { k: 'build', ko: '공사금액 입증서류', bn: 'নির্মাণ কাজের অঙ্কের প্রমাণ', w: 'boss', need: 'cond', d: 'শুধু নির্মাণ খাতে।' },
    { k: 'guar', ko: '신원보증서', bn: 'মালিকের জামিননামা', w: 'boss', need: 'cond', d: 'অফিস চাইলে।' }
  ]
};
