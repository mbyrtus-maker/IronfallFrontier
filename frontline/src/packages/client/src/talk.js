"use strict";
/**
 * Designer 29 Nov: AI pilot personalities and trash talk, and the player's canned taunts. Cosmetic only (client side):
 * the traits that change behaviour live in the sim (flbots.ts TRAITS); these are the voices that go with them.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.VOICES = exports.PERSONAS = exports.TAUNTS = void 0;
exports.botLine = botLine;
/** The player's canned taunts (the . key after a kill, then 1-5). */
exports.TAUNTS = [
    "Sit down.",
    "Was that your best?",
    "Back to the drop pod with you.",
    "GG. Well, G for me.",
    "Tell your Core I said hi.",
];
/** Designer 29 Nov (later): the voice goes with the trait (the sim deals each named pilot a random trait per match). */
exports.VOICES = {
    patient: { title: "the patient", lines: { kill: ["One breath, one shot.", "You stood still too long.", "Patience wins wars."], died: ["Noted. I'll be waiting.", "A lucky angle.", "I can wait."], reply: ["Talk is cheap. Rounds are not.", "Keep talking. I'm counting.", "Hm."], streak: ["Still waiting for a challenge."], revenge: ["Told you I could wait."] } },
    stubborn: { title: "the immovable", lines: { kill: ["I don't move. You do.", "This lane is mine.", "Again? Fine."], died: ["I'll be back on this exact spot.", "Not one step back.", "That changes nothing."], reply: ["Words don't take ground.", "Come move me.", "I've heard worse from artillery."], streak: ["Who's next? Same answer."], revenge: ["Same spot. Same result."] } },
    protective: { title: "the guardian", lines: { kill: ["Stay away from my squad.", "That's what you get for picking on them.", "Nobody touches my team."], died: ["Someone cover the others!", "Patch me up, I'm coming back.", "Fine. Don't touch my team."], reply: ["Save your breath, you'll need it.", "I've stitched up worse mouths than yours.", "Cute."], streak: ["Nobody touches my people."], revenge: ["Do no harm. Mostly."] } },
    aggressive: { title: "the reckless", lines: { kill: ["TOO SLOW!", "Next! Who's next?!", "Ha! Come on, give me more!"], died: ["Lucky! Rematch, now!", "You got me. Won't happen twice.", "That's ONE."], reply: ["Big talk from a respawn timer!", "Come say that in my lane!", "Keep yapping, I'm coming."], streak: ["Can't stop me! Won't stop me!"], revenge: ["REMATCH WON!"] } },
    brute: { title: "the brute", lines: { kill: ["Crunch.", "Too small.", "Flattened."], died: ["I remember your face.", "You'll pay for that.", "Grr."], reply: ["Hmph. Squish.", "Say it to my treads.", "I'm coming to your lane."], streak: ["Bigger is better."], revenge: ["Found you."] } },
    vengeful: { title: "the vengeful", lines: { kill: ["Debt collected.", "You'll remember me.", "Marked and finished."], died: ["I know your lane now.", "This isn't over.", "Mark my words."], reply: ["I keep a list. You're on it.", "Enjoy it while it lasts.", "Remember this moment."], streak: ["The list gets shorter."], revenge: ["Paid in full."] } },
    cautious: { title: "the careful", lines: { kill: ["Calculated.", "Sorry. Not sorry.", "Risk assessed. Risk removed."], died: ["Bad odds. Recalculating.", "Should have stayed back.", "Noted for next time."], reply: ["Statistically, you'll miss next time.", "I've seen your accuracy.", "Interesting choice of words."], streak: ["Playing it safe pays."], revenge: ["As predicted."] } },
    showboat: { title: "the showboat", lines: { kill: ["Did everyone see that? Replay it!", "Style points: mine.", "Smile, you're on my highlight reel."], died: ["Okay, that was a good one. For you.", "Cut that from the replay.", "I was posing. Doesn't count."], reply: ["Autographs after the match.", "You wish you had my fans.", "Louder, the cameras can't hear you."], streak: ["They should name a lane after me."], revenge: ["And the crowd goes wild!"] } },
    hunter: { title: "the hunter", lines: { kill: ["Tracked. Tagged. Bagged.", "I smelled you three ridges away.", "The hunt's over."], died: ["The prey bites back. Interesting.", "Now I have your scent.", "Run while you can."], reply: ["Prey doesn't get to talk.", "Keep moving. It helps me track you.", "Mm. Noisy."], streak: ["Another trophy."], revenge: ["Caught you at last."] } },
    tactician: { title: "the tactician", lines: { kill: ["Exactly as planned.", "Checkmate.", "You walked into the crossfire."], died: ["A gambit. I'll adjust.", "Flanked. Well played.", "Revising the plan."], reply: ["Your strategy needs work.", "Emotion is a poor tactic.", "I've already planned your next death."], streak: ["The plan is working."], revenge: ["Contingency executed."] } },
    berserker: { title: "the berserker", lines: { kill: ["RAAAH!", "MORE!", "BLOOD AND STEEL!"], died: ["NOT... ENOUGH!", "I'll tear through you next time!", "HAHA! AGAIN!"], reply: ["WORDS! FIGHT ME!", "YOU TALK, I SMASH.", "COME HERE!"], streak: ["CAN'T. STOP."], revenge: ["TOLD YOU! RAAH!"] } },
    sentinel: { title: "the sentinel", lines: { kill: ["Perimeter holds.", "Contact neutralised.", "Nothing gets past this post."], died: ["Post breached. Re-establishing.", "Sentinel down. Reinforce.", "I'll be back on watch."], reply: ["Noted and logged.", "Stay off my perimeter.", "Your file just got longer."], streak: ["Post secure. Still."], revenge: ["Breach closed."] } },
    joker: { title: "the joker", lines: { kill: ["Knock knock. Who's dead? You.", "Oops! Did I do that?", "Ha! Classic."], died: ["Ha! Okay, you got me. Good one.", "Ow. Funny, though.", "That one's going in my set."], reply: ["Is that your best line? Mine are better.", "Heckling? From a respawn screen?", "Tough crowd."], streak: ["I'm on a roll! Get it?"], revenge: ["And for my next trick..."] } },
    veteran: { title: "the veteran", lines: { kill: ["Been doing this since before you were drafted.", "Old tricks still work.", "Kid, keep your head down."], died: ["Huh. Haven't seen that one in years.", "Getting slow in my old age.", "Good shot, rookie."], reply: ["I've had louder sergeants.", "Save it for the debrief.", "Heard it all before."], streak: ["Still got it."], revenge: ["Experience wins."] } },
    zealot: { title: "the zealot", lines: { kill: ["For the Hegemony!", "Purged.", "Your end was written."], died: ["My death serves the cause!", "I return. Always.", "The cause outlives me."], reply: ["Heretic noise.", "Your words are dust.", "Kneel."], streak: ["The faithful advance!"], revenge: ["Judgement delivered."] } },
    opportunist: { title: "the opportunist", lines: { kill: ["Thanks for the opening.", "Free kill. Love those.", "You were busy. I wasn't."], died: ["Bad timing. Mine, for once.", "Fine, you saw me.", "I'll wait for a better moment."], reply: ["Words don't pay. Kills do.", "Talk all you want, I'll take the bounty.", "Mm-hm."], streak: ["Easy pickings today."], revenge: ["Opportunity knocks twice."] } },
    cold: { title: "the cold", lines: { kill: ["Target down.", "Confirmed.", "Next."], died: ["Acceptable loss.", "Recorded.", "Resuming."], reply: ["Irrelevant.", "Noted.", "..."], streak: ["Efficiency remains high."], revenge: ["Account settled."] } },
};
/** The roster's default traits (before the match deals them out). */
exports.PERSONAS = { Vance: { trait: "patient" }, Okoro: { trait: "stubborn" }, Reyes: { trait: "protective" }, Kade: { trait: "aggressive" }, Morrow: { trait: "brute" }, Ishi: { trait: "vengeful" }, Brask: { trait: "cautious" } };
/** The voice for a named pilot with this match's trait (or its default). */
function voiceOf(name, trait) { return exports.VOICES[trait || exports.PERSONAS[name]?.trait] ?? null; }
exports.voiceOf = voiceOf;
/** A line for named pilot `name` on occasion `what` (deterministic-ish variety by `seed`), or null. */
function botLine(name, what, seed, trait) {
    const P = voiceOf(name, trait);
    const L = P && P.lines[what];
    if (!L || !L.length)
        return null;
    return L[Math.abs(Math.floor(seed)) % L.length];
}
