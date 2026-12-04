// Timing for "Jamais deux sans trois". Beat start = when each voice file (audio/B1..B6.mp3) starts.
// Caption segments are relative to their beat, measured from the pauses in each take.
const beats = [0.3, 5.4, 22.7, 49.4, 60.5, 74.4];
const seg = [
  [[0, .91, 'Five goals.'], [1.32, 2.11, 'Two derbies.'], [2.45, 3.32, 'And on Sunday…'], [3.67, 4.41, "there's a third."]],
  [[0, 3.52, 'November last year, Eze scores a hat-trick against Spurs.'], [4.09, 7.34, 'First Arsenal player to do that since 1978.'], [7.9, 9.05, 'Then in February,'], [9.32, 10.44, 'he goes to their place…'], [10.79, 11.94, 'and scores two more.'], [12.47, 16.47, 'No Arsenal player had ever scored five against Spurs in one season.']],
  [[0, 2.11, 'So I went back through all five.'], [2.51, 4.19, "The finishing's lovely, obviously."], [4.7, 6.07, 'But look at when he scores.'], [6.54, 7.17, 'The first one —'], [7.51, 14.28, 'Spurs half-clear, Rice moves it on first time, and Eze is already gone, straight between Palhinha and Bentancur.'], [14.94, 17.63, 'The next one, thirty-five seconds after half-time.'], [17.95, 19.17, "Spurs haven't even settled."], [19.66, 22.09, 'And at their place, he wins the ball back himself,'], [22.41, 23.7, "Saka's shot gets saved…"], [24.08, 25.04, "and who's following it in?"], [25.57, 25.91, 'Eze.']],
  [[0, 3.25, "That's three of the five where Spurs just weren't set."], [3.69, 6.08, 'A loose ball, a restart, a turnover.'], [6.61, 7.82, "That's his moment, I think."], [8.26, 10.32, "Half a second where nobody's picked him up."]],
  [[0, 1.62, "Sunday's a different game, though."], [1.99, 4.01, 'No Saka. No Zubimendi.'], [4.52, 8.18, "De Zerbi's in charge at Spurs now, and he's been rotating a lot."], [8.71, 11.0, "And it's been a slower start to the season for Eze —"], [11.33, 13.12, 'even if he scored on Tuesday at Brentford.']],
  [[0, 3.59, 'So… in France we say jamais deux sans trois.'], [4.08, 5.51, 'Never two without three.'], [6.11, 6.57, 'My read?'], [7.12, 9.69, 'If Spurs press high and lose it in midfield…'], [10.05, 10.59, 'yeah.'], [11.02, 11.83, 'I think he gets one.'], [12.43, 14.71, 'Watch the few seconds after every turnover.'], [15.28, 16.29, 'Does he score on Sunday?'], [16.77, 17.95, 'Tell me.']],
];
const TL = {
  beats,
  scene: beats.map(b => Math.max(0, b - 0.2)),
  captions: seg.flatMap((s, i) => s.map(([a, b, text]) => ({ s: beats[i] + a, e: beats[i] + b, text }))),
  notSet: [0, 1, 4], // goal chips where Spurs weren't set: 41', 46', 61'
  duration: 96,
};
if (typeof module !== 'undefined') module.exports = TL;
