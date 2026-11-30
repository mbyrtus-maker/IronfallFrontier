"use strict";
/**
 * Designer 29 Nov: AI pilot personalities and trash talk, and the player's canned taunts. Cosmetic only (client side):
 * the traits that change behaviour live in the sim (flbots.ts TRAITS); these are the voices that go with them.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERSONAS = exports.TAUNTS = void 0;
exports.botLine = botLine;
/** The player's canned taunts (the . key after a kill, then 1-5). */
exports.TAUNTS = [
    "Sit down.",
    "Was that your best?",
    "Back to the drop pod with you.",
    "GG. Well, G for me.",
    "Tell your Core I said hi.",
];
/** Per named pilot: trait (as in the sim), and lines for: kill (it killed a player), died (a player killed it), reply (to a
 *  player's taunt), streak (it is on a streak), revenge (it killed the player who last killed it). */
exports.PERSONAS = {
    Vance: { trait: "patient", title: "the patient", lines: {
            kill: ["One breath, one shot.", "You stood still too long.", "Patience wins wars."],
            died: ["Noted. I'll be waiting.", "A lucky angle.", "I can wait."],
            reply: ["Talk is cheap. Rounds are not.", "Keep talking. I'm counting.", "Hm."],
            streak: ["Still waiting for a challenge."],
            revenge: ["Told you I could wait."] } },
    Okoro: { trait: "stubborn", title: "the immovable", lines: {
            kill: ["I don't move. You do.", "This lane is mine.", "Again? Fine."],
            died: ["I'll be back on this exact spot.", "Not one step back.", "That changes nothing."],
            reply: ["Words don't take ground.", "Come move me.", "I've heard worse from artillery."],
            streak: ["Who's next? Same answer."],
            revenge: ["Same spot. Same result."] } },
    Reyes: { trait: "protective", title: "the medic", lines: {
            kill: ["Stay away from my squad.", "That's what you get for picking on them.", "Triage says: you."],
            died: ["Someone cover the others!", "Patch me up, I'm coming back.", "Fine. Don't touch my team."],
            reply: ["Save your breath, you'll need it.", "I've stitched up worse mouths than yours.", "Cute."],
            streak: ["Nobody touches my people."],
            revenge: ["Do no harm. Mostly."] } },
    Kade: { trait: "aggressive", title: "the reckless", lines: {
            kill: ["TOO SLOW!", "Next! Who's next?!", "Ha! Come on, give me more!"],
            died: ["Lucky! Rematch, now!", "You got me. Won't happen twice.", "That's ONE."],
            reply: ["Big talk from a respawn timer!", "Come say that in my lane!", "Keep yapping, I'm coming."],
            streak: ["Can't stop me! Won't stop me!"],
            revenge: ["REMATCH WON!"] } },
    Morrow: { trait: "brute", title: "the brute", lines: {
            kill: ["Crunch.", "Too small.", "Flattened."],
            died: ["I remember your face.", "You'll pay for that.", "Grr."],
            reply: ["Hmph. Squish.", "Say it to my treads.", "I'm coming to your lane."],
            streak: ["Bigger is better."],
            revenge: ["Found you."] } },
    Ishi: { trait: "vengeful", title: "the vengeful", lines: {
            kill: ["Debt collected.", "You'll remember me.", "Marked and finished."],
            died: ["I know your lane now.", "This isn't over.", "Mark my words."],
            reply: ["I keep a list. You're on it.", "Enjoy it while it lasts.", "Remember this moment."],
            streak: ["The list gets shorter."],
            revenge: ["Paid in full."] } },
    Brask: { trait: "cautious", title: "the careful", lines: {
            kill: ["Calculated.", "Sorry. Not sorry.", "Risk assessed. Risk removed."],
            died: ["Bad odds. Recalculating.", "Should have stayed back.", "Noted for next time."],
            reply: ["Statistically, you'll miss next time.", "I've seen your accuracy.", "Interesting choice of words."],
            streak: ["Playing it safe pays."],
            revenge: ["As predicted."] } },
};
/** A line for named pilot `name` on occasion `what` (deterministic-ish variety by `seed`), or null. */
function botLine(name, what, seed) {
    const P = exports.PERSONAS[name];
    const L = P && P.lines[what];
    if (!L || !L.length)
        return null;
    return L[Math.abs(Math.floor(seed)) % L.length];
}
