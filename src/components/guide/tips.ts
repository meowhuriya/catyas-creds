/** What the guide says on each tab. Matched by the longest path prefix. Short, friendly, one idea per tip. */
export interface TabTips { title: string; tips: string[] }

export const TIPS: Record<string, TabTips> = {
  "/": { title: "Welcome to Valeria's Creds!", tips: [
    "Hi, I'm Huriya, I made this app. I'll pop up on each tab the first time you open it to show you around.",
    "This is Today: your upcoming exams, assignments that are due, and your courses, all in one place.",
    "Tap the little face button in the corner any time to hear the tips for a page again.",
  ] },
  "/hq": { title: "Semester 2", tips: [
    "Start with the green card at the top. It's the one thing to do first today.",
    "The ring shows today's progress, and the cards next to it show days left to mids and your coding count.",
    "Use the tabs across the top to see the calendar, academics, labs, marks and more.",
  ] },
  "/learn": { title: "Lessons", tips: [
    "Pick a subject, then open the lesson for today. They're in the order you should study them.",
    "Each lesson explains from zero, then checks you with small questions as you read. Answer them honestly!",
    "Finish a unit's lessons to unlock its unit test.",
  ] },
  "/focus": { title: "Focus", tips: [
    "Add your to-dos for the day, then start the timer on one.",
    "Finishing your to-dos earns a rank for the day. All done plus your focus goal is Grand Archon!",
    "Every 25 focused minutes also gives you 5 pixels for the Class wall.",
  ] },
  "/cafe": { title: "Study Cafe", tips: [
    "Tap a free chair, then pick a drink. Your drink is your timer: green tea is 15 minutes, iced matcha is 90.",
    "Everyone studying right now sits at the tables, so you're never studying alone.",
    "Each finished drink stamps your loyalty card. Ten stamps fill a card.",
  ] },
  "/cards": { title: "Flashcards", tips: [
    "Read the question, answer it in your head, then tap to flip the card.",
    "Rate how well you knew it. Cards you find hard come back sooner.",
    "On a laptop: Space flips, 1 to 4 rates, Z undoes.",
  ] },
  "/prep": { title: "Exams", tips: [
    "Add each exam with its date, or upload your question bank to make one.",
    "The app spreads your revision over the days you have left, a little every day.",
  ] },
  "/assignments": { title: "Assignments", tips: [
    "Add each assignment with its subject and due date.",
    "Tick it off when it's submitted. Anything due soon also shows on Today.",
  ] },
  "/grades": { title: "Grades & GPA", tips: [
    "Enter your marks to see your grades and SGPA, worked out with the JNTUH R25 rules.",
    "Open \"How marks and GPA work\" if you want to see exactly how it's calculated.",
  ] },
  "/class": { title: "Class board", tips: [
    "Announcements, deadlines and links for the whole class live here.",
    "Use the filters to see only one subject or one kind of post.",
  ] },
  "/wall": { title: "Class wall", tips: [
    "This is one picture the whole class draws together, one pixel at a time.",
    "Pick a colour, then tap a square. Drag to move around, pinch or scroll to zoom.",
    "You earn 5 pixels for every 25 minutes you study. Switch to \"Who drew it\" to see who painted what.",
  ] },
  "/avatar": { title: "My avatar", tips: [
    "Make yourself! Skin, hair, hijab, hats, outfits, accessories and background are all in the tabs.",
    "Tap Shuffle for a surprise look, then Save. Your avatar shows in the cafe, on the Leaderboard and on the Class board.",
    "Locked parts unlock when you earn ranks in Focus.",
  ] },
  "/leaderboard": { title: "Leaderboard", tips: [
    "See how you rank with everyone, by study time and topics mastered.",
    "Join a squad with a code to compete with just your friends.",
  ] },
  "/deen": { title: "Namaz & Quran", tips: [
    "Tick each prayer as you pray it, and log your Quran reading.",
    "Missed a day? Tap it on the calendar to fill it in.",
  ] },
  "/settings": { title: "Settings", tips: [
    "Set your name and hall ticket number here. Only you can see them.",
    "Change the app's look from the palette button at the top.",
  ] },
};

export function tipsFor(path: string): { key: string; tab: TabTips } | null {
  let best: string | null = null;
  for (const k of Object.keys(TIPS)) {
    const hit = k === "/" ? path === "/" : path === k || path.startsWith(k + "/");
    if (hit && (!best || k.length > best.length)) best = k;
  }
  return best ? { key: best, tab: TIPS[best] } : null;
}
