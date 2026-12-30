// Approved ortho events, used by /events and the home page. Finished events hide themselves.
// After any edit here, raise ?v= on this file in events.html and index.html: Cloudflare caches .js for 4 hours.
// Add or change a row only after Dr. Mohamed approves it.
const AO='https://aof-p-001.sitecorecontenthub.cloud/api/public/content/asset-452f9f80e3084b3983404c08759ed7ef';
// one row per approved event: start, end, title, organiser, type, city ('' = online), Cairo time, fee, link, link is a registration page
// optional last item for separate weekly days, or in person + online: {days: text shown, online: 1, cal: Google Calendar dates, recur: rule}
// or extra details: {note: second line of text, btn: text of the link button}
// or a poster: {img: name in img/events/ (name.webp full size, name-s.webp thumbnail), pdf: organiser's brochure link, pdfName: its text}
const EVENTS=[
['2027-01-08','2027-01-08','EOA-BEOS Journal Club: Hip','Egyptian Orthopaedic Association + BEOS','web','','9:00 مساءً','مجاني','https://orthoxcel.co.uk/journal-club',1],
['2027-02-04','2027-02-05','Orthopaedic Frontiers 2027','Mansoura University, Orthopaedic Surgery Department','conf','رأس البر، شتيجنبرجر','','','',0,{img:'frontiers-2027'}],
['2027-03-17','2027-03-18','20th ESSHM International Conference','Egyptian Society for Surgery of the Hand and Microsurgery','conf','القاهرة، هيلتون جراند نايل','','من 6,000 جنيه (حجز مبكر)','https://esshm.org/annual-congress/registration/',0,{img:'esshm-2027',pdf:'https://esshm.org/wp-content/uploads/2026/10/ESSHM-2027-Conference-Brochure.pdf'}],
['2027-03-17','2027-03-20','Cairo Deformity Course','Egyptian Orthopaedic Association','course','القاهرة، فندق البارون','','','https://cairodeformitycourse.com/',0,{img:'cairo-deformity-2027'}],
['2027-03-18','2027-03-18','Mastering Primary TKA','Dr. Ahmed Soliman Elbanna (course organizer)','course','القاهرة، تريومف بلازا','','مجاني','',0,{img:'primary-tka-2027'}],
['2027-03-19','2027-03-20','Cadaveric Course: Hands-On Wrist Arthroscopy','ESSHM','course','القاهرة، معمل جامعة عين شمس','','30,000 جنيه','https://esshm.org/annual-congress/registration/',0,{img:'esshm-wrist-2027'}],
['2027-04-07','2027-04-10','10th Assiut Orthopaedic and Trauma Conference (AOTC)','Pure Spot Events Management','conf','سوما باي، كاريبيان ورلد','','','https://purespot.org/',0,{img:'aotc-2027'}],
['2027-04-14','2027-04-17','Kasr Al Ainy International Foot & Ankle Course (KAFA27)','Kasr Al Ainy, Core Events','course','القاهرة، سوفيتيل داون تاون النيل','','الكورس الدولي 700 دولار + 14% ضريبة (حجز مبكر قبل 15 يناير)','https://kafa-2027-abstract.pages.dev/',0,{note:'4 أيام: كسور مؤخرة القدم، إصابات ملاعب القدم والكاحل، الفحص الإكلينيكي، جراحات مباشرة. آخر ميعاد لتقديم الأبحاث 10 مارس 2027. للتسجيل: Sales@core-event.net',btn:'قدم بحثك',img:'kafa-2027'}],
['2027-06-03','2027-06-05','18th Mansoura International Foot & Ankle Course (MIFAC)','Core Events','course','رأس البر','','','',0],
['2029-05-22','2029-05-25','ICSES 2029: Congress on Shoulder and Elbow Surgery','International Board of Shoulder and Elbow Societies','conf','القاهرة','','','https://www.icses2029.com/',0,{img:'icses-2029'}],
['2027-01-25','2027-01-25','The Future of Spine Surgery is Intelligent','EFORT','web','','8:00 مساءً','مجاني','https://efort.webinargeek.com/20270125',1],
['2027-01-28','2027-01-28','Advanced Seminar: Periprosthetic Fractures','AO Trauma','conf','القاهرة','','','https://eduevents.aofoundation.org/evt/s/evt-event/a1oTG00000L12nK',1,{pdf:'https://aofnd.my.salesforce.com/sfc/p/680000028WDN/a/TG000004pQsb/Bai19Qvg9fy.JE8c5WvUsznqbwQrwzTb5lo2_PwYFF8',pdfName:'برنامج الكورس'}],
['2027-02-03','2027-02-03','EBOT Exam: Are You Ready for Assessment?','EFORT','web','','8:00 مساءً','مجاني','https://efort.webinargeek.com/20270203',1,{img:'efort-ebot-2027'}],
['2027-05-07','2027-05-08','Symposium: Carpal Fractures','AO Trauma + Egyptian Society for Surgery of the Hand','conf','القاهرة','','',AO,0],
['2027-06-30','2027-07-03','Basic Principles of Fracture Management','AO Trauma','course','القاهرة','','','https://eduevents.aofoundation.org/evt/s/evt-event/a1oTG00000L12mr',1],
['2027-07-02','2027-07-03','Basic Principles of Fracture Management for ORP','AO Trauma','course','القاهرة','','','https://eduevents.aofoundation.org/evt/s/evt-event/a1oTG00000L12bw',1,{pdf:'https://aofnd.my.salesforce.com/sfc/p/680000028WDN/a/TG000004g97p/902uCm_PE4ITc.R3YFP2a8Qc6Ga7Ga79SbagJDgF_1o',pdfName:'برنامج الكورس'}],
['2027-07-04','2027-07-07','Advanced Principles of Fracture Management','AO Trauma','course','القاهرة','','','https://eduevents.aofoundation.org/evt/s/evt-event/a1oTG00000L12nj',1,{pdf:'https://aofnd.my.salesforce.com/sfc/p/680000028WDN/a/TG000004j6oX/9eWcTFfRO00DP9ny9Twm2Uht24kI4AiiQt9BQULuhkA',pdfName:'برنامج الكورس'}],
['2027-07-09','2027-07-11','Master Course: Pelvic and Acetabular Fracture Management','AO Trauma','course','القاهرة','','','https://eduevents.aofoundation.org/evt/s/evt-event/a1oTG00000L12mx',1],
['2027-07-10','2027-07-12','Master Course: Lower Extremity Approaches','AO Trauma','course','القاهرة','','','https://eduevents.aofoundation.org/evt/s/evt-event/a1oTG00000L11TU',1],
['2027-11-26','2027-11-27','Symposium: Updates in Ankle Injuries','AO Trauma + Egyptian Orthopaedic Association','conf','القاهرة','','',AO,0],
['2027-01-08','2027-01-15','AIMI Advanced Course: Artificial Intelligence, Medical Intelligence','Egyptian Medical Syndicate Training Center (SCOPE)','course','مركز SCOPE بنقابة الأطباء أو أونلاين','من 9:00 صباحًا لـ 3:00 مساءً، لكل الممارسين الصحيين','للمصريين 3,500 جنيه للدفعة الأولى (الأساسي 5,000)، والطلاب 2,000','https://forms.gle/fgrit87LT3w28Lpz8',1,{days:'8 & 15',online:1,cal:'20270108T090000/20270108T150000&ctz=Africa/Cairo',recur:'RRULE:FREQ=WEEKLY;COUNT=2',img:'aimi-advanced-2027'}]];
