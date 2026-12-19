import type { Content, Question, Section } from "./website";

function faq(category: number, bn: string, en: string, answerBn: string, answerEn: string): Question {
  return { category, hidden: false, question: { bn, en }, answer: { bn: answerBn, en: answerEn } };
}
export const contact = { phone: "+8801712621585", whatsapp: "+8801712621585", email: "contact@unmukto.com.bd" };
export const questions = [
  faq(
    0,
    "কীভাবে ট্যুর বুক করব?",
    "How do I book?",
    "ট্যুর ও তারিখ বেছে নিন। গুগল দিয়ে সাইন ইন করে যাত্রীদের তথ্য দিন। সব তথ্য মিলিয়ে বুকিংয়ের নির্দেশনা অনুসরণ করুন।",
    "Choose a tour and date, sign in with Google and enter the traveller details. Review your choices and follow the checkout instructions.",
  ),
  faq(
    1,
    "কীভাবে পেমেন্ট করব?",
    "How can I pay?",
    "বুকিং পাতায় দেখানো মাধ্যমে টাকা পাঠান। যাচাইয়ের জন্য টাকার পরিমাণ ও ট্রানজ্যাকশন আইডি জমা দিন।",
    "Use a method shown at checkout. After transferring the money, submit the amount and transaction ID for review.",
  ),
  faq(
    2,
    "বাতিল করলে কত টাকা ফেরত পাব?",
    "How much will I get back if I cancel?",
    "আমার বুকিং থেকে ভ্রমণের বিস্তারিত খুলুন। বাতিলের শেষ সময় ও যাচাই করা টাকার কত অংশ ফেরত পাবেন তা সেখানে দেখুন।",
    "Open your trip in My bookings. Cancellation & refund shows the deadline and estimated refund based on verified payments.",
  ),
  faq(
    0,
    "আসন কতক্ষণ সংরক্ষিত থাকে?",
    "How long is my reservation held?",
    "সাধারণত ১৫ মিনিট। পেমেন্ট পাতায় শেষ সময় দেখুন। সময় শেষ হলে আসন নিশ্চিত থাকে না।",
    "A standard hold lasts 15 minutes. Check the deadline on the payment page. Space is no longer guaranteed after expiry.",
  ),
  faq(
    1,
    "অগ্রিম দিয়ে বুক করা যাবে?",
    "Can I pay a deposit?",
    "ট্যুরে দেখানো ন্যূনতম অগ্রিম বা পুরো টাকা দিতে পারেন। বাকি টাকা দিতে আমার বুকিং খুলুন।",
    "You can pay the minimum shown for your tour or pay in full. Open My bookings to pay a remaining balance.",
  ),
  faq(
    1,
    "পেমেন্ট যাচাই চলছে। এখন কী করব?",
    "My payment is under review. What should I do?",
    "একই টাকা আবার পাঠাবেন না। আমার বুকিংয়ে অবস্থা দেখুন। তথ্য ভুল হলে যাচাইয়ের পর সংশোধন করে জমা দিন।",
    "Please don’t transfer the same amount again. Check My bookings for updates. If the details are rejected, check the amount and reference before resubmitting.",
  ),
  faq(
    2,
    "টাকা ফেরতের অবস্থা কোথায় দেখব?",
    "How do I track a refund?",
    "আমার বুকিংয়ের ইতিহাসে বাতিল করা বুকিং খুলুন। ফেরতের পরিমাণ ও অবস্থা দেখা যাবে।",
    "Open the cancelled trip under History in My bookings to see the refund amount and status.",
  ),
  faq(
    3,
    "কোথায় ও কখন পৌঁছাতে হবে?",
    "Where and when should I arrive?",
    "আমার বুকিংয়ে নিশ্চিত ভ্রমণের নির্দেশনা দেখুন। ওঠার স্থান বা সময় না থাকলে আমাদের সঙ্গে যোগাযোগ করুন।",
    "Open Travel instructions for your confirmed trip. Contact us if the pickup location or reporting time is still pending.",
  ),
  faq(
    3,
    "কী সঙ্গে নেব?",
    "What should I pack?",
    "ভ্রমণের নির্দেশনায় দেওয়া প্রস্তুতির তালিকা দেখুন। ভাউচার ডাউনলোড করে রাখুন।",
    "Check the packing notes under Travel instructions, when available. Save your voucher before leaving.",
  ),
  faq(
    4,
    "আসন ও রুম নম্বর কোথায় পাব?",
    "Where can I see my seat and room?",
    "আমার বুকিং থেকে ভ্রমণের বিস্তারিত খুলুন। বরাদ্দ হলে যাত্রীদের নামের সঙ্গে আসন ও রুম নম্বর দেখা যাবে।",
    "Open your trip in My bookings. Seats and rooms appear beside traveller names once assigned. A confirmed booking can still be waiting for assignments.",
  ),
];
export const about = {
  en: `A weekend in the hills or a few days by the sea starts with a handful of practical questions. Where do we meet? What’s included? How much should we pay now?

## Why we built Unmukto
We want planning a group trip across Bangladesh to feel as straightforward as choosing the destination. Compare departure dates, follow the itinerary day by day and see the fare for your group before you reserve.

## Your trip in one place
Keep your voucher, pickup details and payment history together in My bookings. As seats and rooms are assigned, you can see them for each traveller.

## Travel with care
Check the meeting point before leaving and tell us about any special travel needs in advance. Respect local customs, ask before taking portraits and take your litter home.`,
  bn: `পাহাড়ে এক সপ্তাহান্ত কিংবা সমুদ্রের ধারে কয়েকটা দিন। যাত্রার আগে কিছু প্রশ্ন সবারই থাকে। কোথায় দেখা হবে? ভাড়ায় কী কী আছে? এখন কত টাকা দিতে হবে?

## উন্মুক্ত কেন
বাংলাদেশের নানা প্রান্তে দল নিয়ে ঘোরার পরিকল্পনা সহজ করাই আমাদের লক্ষ্য। বুকিংয়ের আগেই যাত্রার তারিখ মিলিয়ে নিন, প্রতিদিনের ভ্রমণসূচি দেখুন আর পুরো দলের খরচ জেনে নিন।

## ভ্রমণের সব তথ্য এক জায়গায়
আমার বুকিংয়ে পাবেন ভাউচার, ওঠার স্থান ও পেমেন্টের হিসাব। আসন ও রুম বরাদ্দ হলে প্রত্যেক যাত্রীর নামের পাশে তা দেখতে পাবেন।

## যত্ন নিয়ে ভ্রমণ
রওনা দেওয়ার আগে দেখা করার স্থান মিলিয়ে নিন। বিশেষ কোনো প্রয়োজন থাকলে আগে জানান। স্থানীয় রীতিনীতি মেনে চলুন, মানুষের ছবি তোলার আগে অনুমতি নিন এবং ময়লা সঙ্গে ফিরিয়ে আনুন।`,
};
// Policy starting text is server-side and only passed to the authenticated editor.
export const startingContent: Record<Section, Content> = {
  about,
  contact,
  faq: questions,
  booking: {
    en: `## Before you pay
Check your date, traveller details, room choice, fare and minimum deposit. A temporary hold does not confirm a booking. Use the deadline shown at checkout.

## Manual verification
Use only the payment instructions for your booking. Submit the amount and transaction ID. Check My bookings before sending any more money. If the hold expires after a transfer, report the existing transfer so we can check availability and payment.`,
    bn: `## পেমেন্টের আগে
তারিখ, যাত্রীর তথ্য, রুম, ভাড়া ও ন্যূনতম অগ্রিম মিলিয়ে নিন। সাময়িকভাবে আসন রাখলেই বুকিং নিশ্চিত হয় না। পেমেন্ট পাতার সময়সীমা দেখুন।

## পেমেন্ট যাচাই
শুধু আপনার বুকিংয়ে দেওয়া নির্দেশনা ব্যবহার করুন। টাকার পরিমাণ ও ট্রানজ্যাকশন আইডি জমা দিন। আবার টাকা পাঠানোর আগে আমার বুকিং দেখুন। টাকা পাঠানোর পর সময় শেষ হলে আগের লেনদেনের তথ্য দিন, যাতে আমরা আসন ও পেমেন্ট যাচাই করতে পারি।`,
  },
  cancellation: {
    en: `## Check your booking
Cancellation deadlines and refund percentages vary by tour. Open your trip in My bookings to see the terms recorded for your reservation. Cancellation is unavailable during payment review.

## Before confirming
Check the estimated refund based on verified payments. Confirming cancellation releases the entire group’s reservation. Track refund status in History. For a timing update, contact us with your booking reference.`,
    bn: `## আপনার শর্ত দেখুন
বাতিলের সময়সীমা ও টাকা ফেরতের হার ট্যুরভেদে আলাদা। আমার বুকিংয়ে আপনার ভ্রমণের শর্ত দেখুন। পেমেন্ট যাচাই চলাকালে বাতিল করা যায় না।

## বাতিল নিশ্চিত করার আগে
যাচাই করা পেমেন্টের ভিত্তিতে সম্ভাব্য ফেরতের পরিমাণ দেখুন। বাতিল নিশ্চিত করলে পুরো দলের সংরক্ষণ ছেড়ে দেওয়া হয়। ইতিহাসে ফেরতের অবস্থা দেখুন। সময় সম্পর্কে জানতে বুকিং নম্বর দিয়ে যোগাযোগ করুন।`,
  },
  terms: {
    en: `## Traveller responsibilities
Check the itinerary and inclusions, enter accurate traveller details and arrive at the meeting point by the reporting time. Follow safety instructions and respect other travellers and local communities.

## Trip updates
Weather or transport disruptions may affect the route. Check your trip details before departure and contact us if a change affects your plans. Seat and room numbers appear once assigned.`,
    bn: `## যাত্রীর দায়িত্ব
ভ্রমণসূচি ও অন্তর্ভুক্ত সেবা দেখে সঠিক তথ্য দিন। নির্ধারিত সময়ের মধ্যে দেখা করার স্থানে আসুন। নিরাপত্তার নির্দেশনা মানুন এবং সহযাত্রী ও স্থানীয় মানুষের প্রতি শ্রদ্ধাশীল থাকুন।

## যাত্রার পরিবর্তন
আবহাওয়া বা পরিবহন সমস্যায় পথ বদলাতে পারে। রওনা হওয়ার আগে ভ্রমণের তথ্য দেখুন। পরিবর্তনে সমস্যা হলে আমাদের জানান। বরাদ্দ হলে আসন ও রুম নম্বর দেখা যাবে।`,
  },
  privacy: {
    en: `## Information we use
Google sign-in links your name, email and account identifier to your bookings. We use contact and traveller information for reservations, transport, accommodation and booking updates. Payment amounts and transaction references help us verify transfers and track refunds.

## Your account
Cookies maintain sign-in and language preferences. We use service providers for hosting, storage and email. Opening WhatsApp or Maps takes you to another service. Contact us to ask about your records or request a correction. Never send a password, PIN or one-time code.`,
    bn: `## তথ্যের ব্যবহার
গুগল দিয়ে সাইন ইন করলে নাম, ইমেইল ও অ্যাকাউন্ট পরিচিতির সঙ্গে বুকিং যুক্ত হয়। বুকিং, পরিবহন, আবাসন ও খবর জানাতে যোগাযোগ ও যাত্রীর তথ্য ব্যবহার করি। পেমেন্ট যাচাই ও টাকা ফেরতের হিসাব রাখতে পরিমাণ ও লেনদেন নম্বর ব্যবহার করি।

## আপনার অ্যাকাউন্ট
সাইন ইন ও ভাষা মনে রাখতে কুকি ব্যবহার করা হয়। হোস্টিং, তথ্য সংরক্ষণ ও ইমেইলের জন্য সেবাদাতা ব্যবহার করি। হোয়াটসঅ্যাপ বা ম্যাপস খুললে অন্য সেবায় যাবেন। আপনার তথ্য জানতে বা সংশোধন করতে যোগাযোগ করুন। পাসওয়ার্ড, পিন বা ওটিপি পাঠাবেন না।`,
  },
};
