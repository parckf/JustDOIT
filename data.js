/* =========================================================
   JustDoIt — Default Training Splits
   ========================================================= */

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_FULL = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Arms',
  'Core',
  'Cardio',
  'Mobility',
];

const SESSION_TYPES = ['Strength', 'Conditioning', 'Mobility', 'Rest'];

function ex(id, name, muscle, sets, reps, weight, rpe, rest, note = '', done = false) {
  return { id, name, muscle, sets, reps, weight, rpe, rest, note, done };
}

function getDefaultSplits() {
  return {
    ppl: {
      id: 'ppl',
      name: 'Push / Pull / Legs',
      description: '6-day hypertrophy & strength cycle with one dedicated recovery day.',
      days: {
        Mon: [
          {
            id: 'ppl-mon-1',
            title: 'Push A — Strength',
            time: '06:30 AM',
            type: 'Strength',
            duration: 60,
            muscles: ['Chest', 'Shoulders', 'Arms'],
            completed: true,
            notes: 'Focus on controlled 2s eccentric on bench press.',
            exercises: [
              ex('e1', 'Barbell Bench Press', 'Chest', 4, '6–8', '80 kg', '8', 150, 'Pause 1s on chest on last set', true),
              ex('e2', 'Overhead Barbell Press', 'Shoulders', 3, '6–8', '50 kg', '8', 120, 'Brace glutes & ribs down', true),
              ex('e3', 'Incline Dumbbell Press', 'Chest', 3, '10', '28 kg', '8.5', 90, '', true),
              ex('e4', 'Lateral Raises', 'Shoulders', 4, '12–15', '10 kg', '9', 60, '', true),
              ex('e5', 'Rope Triceps Pushdown', 'Arms', 3, '12–15', '24 kg', '8.5', 75, 'Spread rope at bottom', true),
            ],
          },
        ],
        Tue: [
          {
            id: 'ppl-tue-1',
            title: 'Pull A — Strength',
            time: '06:30 AM',
            type: 'Strength',
            duration: 60,
            muscles: ['Back', 'Arms'],
            completed: true,
            notes: 'Initiate pulls through elbows; keep neck neutral.',
            exercises: [
              ex('e6', 'Band-Assisted Pull-Ups', 'Back', 3, '6–10', '', '8', 90, '', true),
              ex('e7', 'Barbell Bent-Over Row', 'Back', 4, '8–10', '70 kg', '8', 120, '', true),
              ex('e8', 'Face Pulls', 'Back', 3, '15', '18 kg', '7.5', 60, 'External rotation focus', true),
              ex('e9', 'Barbell Curl', 'Arms', 3, '10–12', '30 kg', '8.5', 75, '', true),
              ex('e10', 'Hammer Curl', 'Arms', 2, '12', '14 kg', '8', 60, '', true),
            ],
          },
        ],
        Wed: [
          {
            id: 'ppl-wed-1',
            title: 'Legs A — Quad Focus',
            time: '06:30 AM',
            type: 'Strength',
            duration: 65,
            muscles: ['Quads', 'Hamstrings', 'Core'],
            completed: true,
            notes: 'Full warm-up ramp on squats before top sets.',
            exercises: [
              ex('e11', 'Barbell Back Squat', 'Quads', 4, '6–8', '100 kg', '8', 180, 'Depth below parallel', true),
              ex('e12', 'Romanian Deadlift', 'Hamstrings', 3, '8–10', '85 kg', '8', 120, '', true),
              ex('e13', 'Bulgarian Split Squat', 'Quads', 3, '10 / leg', '20 kg', '8.5', 90, '', true),
              ex('e14', 'Standing Calf Raise', 'Quads', 4, '12–15', '60 kg', '8.5', 60, '2s pause in stretch', true),
              ex('e15', 'Hanging Leg Raise', 'Core', 3, '12–15', 'BW', '8', 60, '', true),
            ],
          },
        ],
        Thu: [
          {
            id: 'ppl-thu-1',
            title: 'Zone 2 Run & Mobility',
            time: '05:30 PM',
            type: 'Conditioning',
            duration: 45,
            muscles: ['Cardio', 'Mobility'],
            completed: false,
            notes: 'Conversational pace throughout. Easy nasal breathing.',
            exercises: [
              ex('e16', 'Zone 2 Run / Incline Walk', 'Cardio', 1, '35 min', 'HR 135', '6', 0, 'Keep cadence smooth'),
              ex('e17', '90/90 Hip Switches', 'Mobility', 2, '10 / side', 'BW', '4', 30, ''),
              ex('e18', 'Thoracic Spine Flow', 'Mobility', 2, '8 / side', 'BW', '4', 30, ''),
            ],
          },
        ],
        Fri: [
          {
            id: 'ppl-fri-1',
            title: 'Push B — Hypertrophy',
            time: '06:30 AM',
            type: 'Strength',
            duration: 55,
            muscles: ['Chest', 'Shoulders', 'Arms'],
            completed: false,
            notes: 'Chase clean tension and short rests.',
            exercises: [
              ex('e19', 'Incline Dumbbell Press', 'Chest', 4, '8–10', '30 kg', '8.5', 120, ''),
              ex('e20', 'Incline Push-Ups', 'Chest', 3, '10–15', '', '8.5', 75, 'Begin with a comfortable hand height'),
              ex('e21', 'Cable Lateral Raise', 'Shoulders', 4, '12–15', '7.5 kg', '9', 60, ''),
              ex('e22', 'Dumbbell Flyes', 'Chest', 3, '12–15', '14 kg', '8.5', 75, ''),
              ex('e23', 'Overhead Cable Extension', 'Arms', 3, '12', '20 kg', '8.5', 75, ''),
            ],
          },
        ],
        Sat: [
          {
            id: 'ppl-sat-1',
            title: 'Pull B & Posterior',
            time: '09:00 AM',
            type: 'Strength',
            duration: 60,
            muscles: ['Back', 'Hamstrings', 'Arms'],
            completed: false,
            notes: 'Weekend session — take extra time on warm-up sets.',
            exercises: [
              ex('e24', 'Lat Pulldown', 'Back', 4, '10–12', '60 kg', '8', 90, ''),
              ex('e25', 'Chest-Supported Row', 'Back', 3, '10–12', '28 kg', '8.5', 90, ''),
              ex('e26', 'Seated Leg Curl', 'Hamstrings', 3, '12–15', '45 kg', '8.5', 75, ''),
              ex('e27', 'Rear Delt Flyes', 'Shoulders', 3, '15', '8 kg', '8.5', 60, ''),
              ex('e28', 'Incline Dumbbell Curl', 'Arms', 3, '10–12', '12 kg', '8.5', 75, ''),
            ],
          },
        ],
        Sun: [
          {
            id: 'ppl-sun-1',
            title: 'Rest & Recovery',
            time: 'All Day',
            type: 'Rest',
            duration: 0,
            muscles: ['Mobility'],
            completed: false,
            notes: 'Light walk (8k–10k steps), hydrate well, and prep meals for Monday.',
            exercises: [],
          },
        ],
      },
    },

    upperLower: {
      id: 'upperLower',
      name: 'Upper / Lower',
      description: '4 strength sessions per week balanced with conditioning & active recovery.',
      days: {
        Mon: [
          {
            id: 'ul-mon-1',
            title: 'Upper A — Strength',
            time: '06:30 AM',
            type: 'Strength',
            duration: 60,
            muscles: ['Chest', 'Back', 'Shoulders', 'Arms'],
            completed: false,
            notes: 'Heavy compound focus.',
            exercises: [
              ex('ul1', 'Barbell Bench Press', 'Chest', 4, '5–6', '85 kg', '8', 180, ''),
              ex('ul2', 'Barbell Bent-Over Row', 'Back', 4, '6–8', '75 kg', '8', 150, ''),
              ex('ul3', 'Seated Dumbbell Press', 'Shoulders', 3, '8–10', '22 kg', '8', 120, ''),
              ex('ul4', 'Lat Pulldown', 'Back', 3, '10–12', '60 kg', '8', 90, ''),
              ex('ul5', 'Rope Triceps Pushdown', 'Arms', 3, '12', '24 kg', '8.5', 75, ''),
            ],
          },
        ],
        Tue: [
          {
            id: 'ul-tue-1',
            title: 'Lower A — Squat & Core',
            time: '06:30 AM',
            type: 'Strength',
            duration: 65,
            muscles: ['Quads', 'Hamstrings', 'Core'],
            completed: false,
            notes: '',
            exercises: [
              ex('ul6', 'Barbell Back Squat', 'Quads', 4, '6–8', '102 kg', '8', 180, ''),
              ex('ul7', 'Romanian Deadlift', 'Hamstrings', 3, '8–10', '90 kg', '8', 150, ''),
              ex('ul8', 'Leg Press', 'Quads', 3, '10–12', '160 kg', '8.5', 120, ''),
              ex('ul9', 'Lying Leg Curl', 'Hamstrings', 3, '12', '40 kg', '8.5', 75, ''),
              ex('ul10', 'Cable Crunch', 'Core', 3, '12–15', '35 kg', '8', 60, ''),
            ],
          },
        ],
        Wed: [
          {
            id: 'ul-wed-1',
            title: 'Active Recovery Walk',
            time: '05:30 PM',
            type: 'Mobility',
            duration: 35,
            muscles: ['Mobility', 'Cardio'],
            completed: false,
            notes: 'Easy pace outdoors + hip & shoulder decompression.',
            exercises: [
              ex('ul11', 'Couch Stretch', 'Mobility', 2, '60s / side', 'BW', '4', 30, ''),
              ex('ul12', 'Dead Hang & Scap Pulls', 'Mobility', 3, '45s', 'BW', '5', 45, ''),
            ],
          },
        ],
        Thu: [
          {
            id: 'ul-thu-1',
            title: 'Upper B — Hypertrophy',
            time: '06:30 AM',
            type: 'Strength',
            duration: 55,
            muscles: ['Chest', 'Back', 'Shoulders', 'Arms'],
            completed: false,
            notes: '',
            exercises: [
              ex('ul13', 'Incline Dumbbell Press', 'Chest', 4, '8–10', '30 kg', '8.5', 120, ''),
              ex('ul14', 'Band-Assisted Pull-Ups', 'Back', 3, '6–10', '', '8', 90, ''),
              ex('ul15', 'Lateral Raises', 'Shoulders', 4, '12–15', '10 kg', '9', 60, ''),
              ex('ul16', 'Chest-Supported Row', 'Back', 3, '10–12', '28 kg', '8.5', 90, ''),
              ex('ul17', 'Incline Dumbbell Curl', 'Arms', 3, '10–12', '12 kg', '8.5', 75, ''),
            ],
          },
        ],
        Fri: [
          {
            id: 'ul-fri-1',
            title: 'Lower B — Hinge & Glutes',
            time: '06:30 AM',
            type: 'Strength',
            duration: 60,
            muscles: ['Hamstrings', 'Glutes', 'Quads'],
            completed: false,
            notes: '',
            exercises: [
              ex('ul18', 'Dumbbell Romanian Deadlift', 'Hamstrings', 3, '10–12', '', '8', 120, ''),
              ex('ul19', 'Bulgarian Split Squat', 'Quads', 3, '10 / leg', '20 kg', '8.5', 90, ''),
              ex('ul20', 'Hip Thrust', 'Glutes', 3, '10–12', '100 kg', '8.5', 120, ''),
              ex('ul21', 'Standing Calf Raise', 'Quads', 4, '12–15', '60 kg', '8.5', 60, ''),
            ],
          },
        ],
        Sat: [
          {
            id: 'ul-sat-1',
            title: 'Rowing Erg Conditioning',
            time: '09:30 AM',
            type: 'Conditioning',
            duration: 35,
            muscles: ['Cardio', 'Core'],
            completed: false,
            notes: '',
            exercises: [
              ex('ul22', 'Rowing Erg Intervals', 'Cardio', 6, '500m', 'Mod-Hard', '8', 90, ''),
              ex('ul23', 'Plank Hold', 'Core', 3, '60s', 'BW', '7.5', 60, ''),
            ],
          },
        ],
        Sun: [
          {
            id: 'ul-sun-1',
            title: 'Full Rest Day',
            time: 'All Day',
            type: 'Rest',
            duration: 0,
            muscles: ['Mobility'],
            completed: false,
            notes: 'Sleep in, recover, and reset for the week ahead.',
            exercises: [],
          },
        ],
      },
    },

    fourDay: {
      id: 'fourDay',
      name: '4-Day Split',
      description: 'Classic focused body-part split leaving ample recovery time.',
      days: {
        Mon: [
          {
            id: 'fd-mon-1',
            title: 'Chest & Triceps',
            time: '05:30 PM',
            type: 'Strength',
            duration: 55,
            muscles: ['Chest', 'Arms'],
            completed: false,
            notes: '',
            exercises: [
              ex('fd1', 'Barbell Bench Press', 'Chest', 4, '6–8', '80 kg', '8', 150, ''),
              ex('fd2', 'Incline Dumbbell Press', 'Chest', 3, '10', '28 kg', '8.5', 90, ''),
              ex('fd3', 'Dumbbell Flyes', 'Chest', 3, '12–15', '14 kg', '8.5', 75, ''),
              ex('fd4', 'Rope Triceps Pushdown', 'Arms', 3, '12–15', '24 kg', '8.5', 75, ''),
              ex('fd5', 'Overhead Cable Extension', 'Arms', 3, '12', '20 kg', '8.5', 75, ''),
            ],
          },
        ],
        Tue: [
          {
            id: 'fd-tue-1',
            title: 'Back & Biceps',
            time: '05:30 PM',
            type: 'Strength',
            duration: 55,
            muscles: ['Back', 'Arms'],
            completed: false,
            notes: '',
            exercises: [
              ex('fd6', 'Band-Assisted Pull-Ups', 'Back', 3, '6–10', '', '8', 90, ''),
              ex('fd7', 'Seated Cable Row', 'Back', 4, '10–12', '55 kg', '8', 90, ''),
              ex('fd8', 'Face Pulls', 'Back', 3, '15', '18 kg', '7.5', 60, ''),
              ex('fd9', 'Barbell Curl', 'Arms', 3, '10–12', '30 kg', '8.5', 75, ''),
              ex('fd10', 'Hammer Curl', 'Arms', 3, '12', '14 kg', '8.5', 60, ''),
            ],
          },
        ],
        Wed: [
          {
            id: 'fd-wed-1',
            title: 'Rest Day',
            time: 'All Day',
            type: 'Rest',
            duration: 0,
            muscles: ['Mobility'],
            completed: false,
            notes: 'Mid-week recovery.',
            exercises: [],
          },
        ],
        Thu: [
          {
            id: 'fd-thu-1',
            title: 'Shoulders & Core',
            time: '05:30 PM',
            type: 'Strength',
            duration: 50,
            muscles: ['Shoulders', 'Core'],
            completed: false,
            notes: '',
            exercises: [
              ex('fd11', 'Overhead Barbell Press', 'Shoulders', 4, '6–8', '50 kg', '8', 150, ''),
              ex('fd12', 'Lateral Raises', 'Shoulders', 4, '12–15', '10 kg', '9', 60, ''),
              ex('fd13', 'Rear Delt Flyes', 'Shoulders', 3, '15', '8 kg', '8.5', 60, ''),
              ex('fd14', 'Hanging Leg Raise', 'Core', 3, '12–15', 'BW', '8', 60, ''),
              ex('fd15', 'Dead Bug', 'Core', 3, '10 / side', 'BW', '7.5', 60, ''),
            ],
          },
        ],
        Fri: [
          {
            id: 'fd-fri-1',
            title: 'Legs — Complete',
            time: '05:30 PM',
            type: 'Strength',
            duration: 65,
            muscles: ['Quads', 'Hamstrings', 'Glutes'],
            completed: false,
            notes: '',
            exercises: [
              ex('fd16', 'Barbell Back Squat', 'Quads', 4, '6–8', '100 kg', '8', 180, ''),
              ex('fd17', 'Romanian Deadlift', 'Hamstrings', 4, '8–10', '90 kg', '8', 150, ''),
              ex('fd18', 'Leg Extension', 'Quads', 3, '12–15', '55 kg', '9', 75, ''),
              ex('fd19', 'Seated Leg Curl', 'Hamstrings', 3, '12–15', '45 kg', '8.5', 75, ''),
              ex('fd20', 'Standing Calf Raise', 'Quads', 4, '12–15', '60 kg', '8.5', 60, ''),
            ],
          },
        ],
        Sat: [
          {
            id: 'fd-sat-1',
            title: 'Kettlebell & Zone 2',
            time: '09:30 AM',
            type: 'Conditioning',
            duration: 40,
            muscles: ['Cardio', 'Core'],
            completed: false,
            notes: '',
            exercises: [
              ex('fd21', 'Kettlebell Swings', 'Cardio', 4, '20', '20 kg', '7.5', 60, ''),
              ex('fd22', 'Zone 2 Run / Incline Walk', 'Cardio', 1, '25 min', 'HR 135', '6', 0, ''),
            ],
          },
        ],
        Sun: [
          {
            id: 'fd-sun-1',
            title: 'Rest Day',
            time: 'All Day',
            type: 'Rest',
            duration: 0,
            muscles: ['Mobility'],
            completed: false,
            notes: '',
            exercises: [],
          },
        ],
      },
    },

    custom: {
      id: 'custom',
      name: 'Custom Split',
      description: 'Your personal blank-slate week. Build or duplicate sessions freely.',
      days: {
        Mon: [
          {
            id: 'cu-mon-1',
            title: 'Full Body Starter',
            time: '07:00 AM',
            type: 'Strength',
            duration: 50,
            muscles: ['Quads', 'Chest', 'Back', 'Core'],
            completed: false,
            notes: 'Edit this session or add new days in the Plan Builder.',
            exercises: [
              ex('cu1', 'Goblet Squat', 'Quads', 3, '10–12', '', '8', 90, ''),
              ex('cu2', 'Incline Dumbbell Press', 'Chest', 3, '8–10', '26 kg', '8', 120, ''),
              ex('cu3', 'Single-Arm Dumbbell Row', 'Back', 3, '10 / side', '28 kg', '8', 90, ''),
              ex('cu4', 'Plank Hold', 'Core', 3, '60s', 'BW', '7.5', 60, ''),
            ],
          },
        ],
        Tue: [],
        Wed: [],
        Thu: [],
        Fri: [],
        Sat: [],
        Sun: [
          {
            id: 'cu-sun-1',
            title: 'Rest Day',
            time: 'All Day',
            type: 'Rest',
            duration: 0,
            muscles: ['Mobility'],
            completed: false,
            notes: '',
            exercises: [],
          },
        ],
      },
    },
  };
}
