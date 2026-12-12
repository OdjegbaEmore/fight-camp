// Fight tab reference: the skills you rate, a drill library for each, and the
// combinations the round timer calls out. Plain data, shipped with the app — it
// needs no database, no sync and no AI to work.
//
// Punch numbers are the standard gym count, orthodox stance:
// 1 jab · 2 cross · 3 lead hook · 4 rear hook · 5 lead uppercut · 6 rear uppercut.

export const SKILLS = [
  { id:'jab',        name:'Jab & range',          hint:'Owning distance with the 1: double jabs, jab to the body, jab on the way out.' },
  { id:'power',      name:'Power shots',          hint:'Cross, hooks and uppercuts thrown with balance and the hips behind them.' },
  { id:'combos',     name:'Combinations',         hint:'Putting 3 to 5 punches together and finishing in a safe position.' },
  { id:'defense',    name:'Defense',              hint:'Hands home, slips, rolls, parries and catching shots on the gloves.' },
  { id:'footwork',   name:'Footwork',             hint:'Stance, pivots, cutting angles and moving off the ropes.' },
  { id:'counter',    name:'Countering',           hint:'Making them miss and making them pay: slip-cross, roll-hook, catch-and-shoot.' },
  { id:'ringiq',     name:'Ring IQ & composure',  hint:'Breathing, staying calm under pressure, reading the other fighter, a game plan.' },
  { id:'engine',     name:'Conditioning',         hint:'Keeping output and form for three full rounds, and recovering in the minute.' }
];

export const RATING_WORDS = ['', 'Just starting', 'Learning', 'Solid in drills', 'Solid in sparring', 'A real weapon'];

// how: what to do. dose: a sensible starting amount.
export const DRILLS = [
  { skill:'jab', name:'Jab ladder', how:'Shadowbox jabs only: single, double, triple, then jab to the body and back up top. Step in on every jab, reset your feet after.', dose:'2 × 3 min' },
  { skill:'jab', name:'Range finder on the bag', how:'Touch the bag with a fully extended jab, step back half a step, step in and jab again. The goal is to land at the end of the punch, never smothered.', dose:'3 × 2 min' },
  { skill:'jab', name:'Jab and exit', how:'Jab, then immediately step back or pivot off at an angle. Never stay in front after you throw.', dose:'3 × 2 min' },

  { skill:'power', name:'Hips first', how:'Slow 2s and 3s on the bag, turning the hip and pivoting the foot before the arm moves. Speed up only when the turn is clean.', dose:'3 × 2 min' },
  { skill:'power', name:'Power rounds', how:'Ten hard single shots, ten seconds easy, repeat. Full rotation and balance on every one, feet set before you throw.', dose:'3 × 1 min' },
  { skill:'power', name:'Uppercut setups', how:'From a slight crouch, 3-6 and 5-2 on the bag. Drop the knee on the same side, drive up, hands back to the face.', dose:'2 × 3 min' },

  { skill:'combos', name:'Build-a-combo', how:'Start with 1-2. Each round add a punch (1-2-3, 1-2-3-2, 1-2-3-2-5) and finish every combination with a step out or a slip.', dose:'4 × 2 min' },
  { skill:'combos', name:'Head-body-head', how:'1-2 upstairs, 3 to the body, 3 back upstairs. Bend the knees to go down; don\'t lean.', dose:'3 × 2 min' },
  { skill:'combos', name:'Partner calls', how:'Partner or the timer calls numbers, you throw them on the bag. React to the call, not your own rhythm. Turn on combo calls in Train.', dose:'3 × 3 min' },

  { skill:'defense', name:'Slip line', how:'Under a rope or line, step forward slipping left and right, then roll under with a U shape. Eyes up, hands up the whole time.', dose:'3 × 2 min' },
  { skill:'defense', name:'Catch and shoot', how:'Partner throws a slow jab or cross; catch it on the glove and return a 2 immediately. No pause between the catch and the shot.', dose:'3 × 2 min' },
  { skill:'defense', name:'Hands home', how:'Shadowbox in a mirror and freeze after every punch. If the non-punching hand left your face, do that combo three more times.', dose:'2 × 3 min' },

  { skill:'footwork', name:'Box steps', how:'Step forward, right, back, left without crossing your feet or bringing them together. Then reverse. Stay on the balls of the feet.', dose:'3 × 1 min' },
  { skill:'footwork', name:'Pivot off the jab', how:'Jab, then pivot on the lead foot to change the angle. Throw a 1-2 from the new angle.', dose:'3 × 2 min' },
  { skill:'footwork', name:'Ropes escape', how:'Start with your back near the ropes. Slip or roll, then step out to the side — never straight back.', dose:'3 × 1 min' },

  { skill:'counter', name:'Slip-cross', how:'Slip outside the jab and land the cross as you come back. Partner or shadow; the cross starts from the slip.', dose:'3 × 2 min' },
  { skill:'counter', name:'Roll and hook', how:'Roll under a hook and come up with your own lead hook, then a 2.', dose:'3 × 2 min' },
  { skill:'counter', name:'Make them miss', how:'Defense-only round: no punches back. Then a round where every defensive move gets one punch back.', dose:'2 rounds' },

  { skill:'ringiq', name:'Breathing round', how:'Shadowbox at a steady pace exhaling on every punch, nose breathing between combos. Notice when your shoulders creep up and drop them.', dose:'3 × 3 min' },
  { skill:'ringiq', name:'Game-plan sparring', how:'Before a spar, choose one thing (jab to the body, circling left). Only judge yourself on that one thing afterwards. Log it in Fight.', dose:'Each spar' },
  { skill:'ringiq', name:'Film review', how:'Watch one of your rounds with the sound off. Note one thing that worked and one to fix, and log them.', dose:'Weekly' },

  { skill:'engine', name:'Fight-pace rounds', how:'Three-minute rounds at the output of a real fight: always working, combos every few seconds, one minute rest. This is the test.', dose:'3 × 3 min' },
  { skill:'engine', name:'Tabata punches', how:'Twenty seconds all-out straight punches, ten seconds rest, eight times.', dose:'4 min' },
  { skill:'engine', name:'Last-30 burst', how:'Normal bag round, then flat-out for the final 30 seconds. Rounds are won and lost at the end.', dose:'4 × 3 min' }
];

// What the round timer calls during work rounds.
export const COMBOS = {
  basic: ['1', '1-1', '1-2', '1-1-2', '1-2-3', '2-3-2', '1-2, slip', '1-2-3-2', 'Jab to the body', '1-2, step out', '3-2', '1-6'],
  advanced: ['1-2-3-2', '1-1-2-3', '1-2-5-2', '2-3-2-3', '1-2, roll, 3-2', 'Slip, 2-3-2', '1-6-3-2', '3 body, 3 head, 2', '1-2-3, pivot', 'Catch, 2-3-2', '5-2-3', 'Double jab, 2, roll, 2']
};
