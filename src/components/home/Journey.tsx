import { useState } from 'react';
import { Check, Flower2, Star } from 'lucide-react';
import { FLOWER_DAYS, historyForDevice, journey, resetTime } from '../../utils/journey';
import { wordDoneToday } from '../../utils/dailyWord';
import { fredoka } from '../ui/Pippin';

interface Props {
  day: string;
  username?: string | null;
  passage: string;
  due: number;
  onPractice: () => void;
  onWord: () => void;
  onRace: () => void;
  onReview: () => void;
  onGrove: () => void;
}

export default function Journey({ day, username, passage, due, onPractice, onWord, onRace, onReview, onGrove }: Props) {
  const [tipIndex, setTipIndex] = useState(-1);
  const history = historyForDevice();
  if (wordDoneToday(day)) history[day] = { ...history[day], word: true };
  const { week, active, tasks, count } = journey(day, history);
  const review = tasks.review || (!tasks.race && due > 0);
  const steps = [
    { label: 'Word of the day', done: tasks.word, play: onWord },
    { label: 'Practise ' + passage, done: tasks.practice, play: onPractice },
    { label: review ? 'Wake your verses' : 'Daily Race', done: tasks.review || tasks.race, play: review ? onReview : onRace },
  ];
  const next = steps.find(step => !step.done);
  const name = username?.trim();
  const greeting = !next ? 'You did it' : count ? 'Keep growing' : Object.keys(history).length ? 'Welcome back' : 'Let’s grow';
  const tips = [
    !next ? ['resting', 'We’re done for today. Can you say one verse from memory?']
      : next.play === onPractice ? ['lantern', 'Read ' + passage + ' aloud. Then look away and try the first line.']
      : next.play === onReview ? ['verse-review', 'Try saying the verse before you check the answer. Which words came back first?']
      : next.play === onRace ? ['milestone', 'Take a breath before the race. Read each question all the way through.']
      : ['telescope', 'Try a word with five different letters. You’ll learn more from your first guess!'],
    active >= FLOWER_DAYS ? ['golden-flower', 'Your flower is here to stay. See it in your Grove!']
      : ['seedling', 'One activity counts for the whole day. Play on three different days this week to grow a flower.'],
    ['encouragement', 'What’s one word from Scripture you want to carry with you today?'],
    ['waving', 'I’m glad you’re here. We can take this one step at a time.'],
  ];
  const tip = tips[tipIndex];
  const pose = tip?.[0] ?? (next ? 'peeking' : 'day-complete');
  return (
    <section aria-label="Today’s journey" className="mb-4 rounded-[20px] border-2 border-b-[5px] border-[#ACDEF6] bg-[#EAF8FF] p-4 text-[#203F50]">
      <div className="flex items-center gap-3">
        <button type="button" aria-expanded={!!tip} onClick={() => setTipIndex(tip ? -1 : 0)}
          className="group flex w-[32%] max-w-[132px] shrink-0 flex-col items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2">
          <img src={'/pip/companion/' + pose + '.webp'} alt=""
            className="relative z-10 h-24 w-full object-contain object-bottom motion-safe:transition-transform motion-safe:group-hover:-rotate-3 motion-safe:group-active:scale-95" />
          <span className={'rounded-full border-2 border-[#ACDEF6] bg-white px-2 py-1 text-xs font-extrabold text-[#126891] ' + (pose === 'peeking' ? '-mt-2' : '')}>
            {tip ? 'Close tip' : 'Ask Pip'}
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-extrabold tracking-wider text-[#126891]">TODAY’S JOURNEY · {count}/3</div>
          <h2 style={fredoka} className="break-words text-2xl font-bold">{greeting}{name ? ', ' + name : ''}!</h2>
          <div aria-live="polite">{tip ? <p className="mt-1 rounded-xl bg-white p-2 text-sm font-bold">{tip[1]}</p> : <p className="text-sm font-bold">{!next ? 'A new word and race arrive at ' + resetTime(day) + '.' : next.play === onReview ? 'Let’s see what you remember.' : count ? 'One step at a time. I’m with you!' : 'Start with a five-letter Bible word.'}</p>}</div>
          {tip && <button type="button" className="py-2 text-sm font-extrabold text-[#126891] underline" onClick={() => setTipIndex((tipIndex + 1) % tips.length)}>Another tip</button>}
        </div>
      </div>
      <div className="my-3 flex gap-1.5">
        {steps.map((step, i) => (
          <button type="button" key={step.label} onClick={step.play} aria-label={step.label + (step.done ? ', complete' : '')}
            className="flex-1 text-xs font-extrabold">
            <span className="mb-1 block h-2 rounded-full" style={{ background: step.done ? '#25994F' : '#C6E7F6' }} />
            {step.done && <Check className="inline" size={14}/>}
            {['Word', 'Practice', review ? 'Review' : 'Race'][i]}
          </button>
        ))}
      </div>
      <button type="button" onClick={next?.play ?? onGrove} style={fredoka} className="w-full rounded-[14px] border-b-4 border-[#DF9E12] bg-[#FFCA40] px-3 py-2.5 text-lg font-bold text-[#432E00] hover:brightness-105 active:translate-y-0.5">
        {next ? next.label : 'Visit your Grove'}
      </button>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex gap-1 sm:gap-2" aria-label="Activity on this device">
          {week.map((key, i) => (
            <span key={key} aria-label={key + (history[key] ? ' played' : ' no activity')} aria-current={key === day ? 'date' : undefined}
              className={'grid h-6 w-6 place-items-center rounded-full text-xs font-extrabold ' + (history[key] ? 'bg-[#197747] text-white' : 'bg-white') + (key === day ? ' ring-2 ring-[#237AA4] ring-offset-1' : '')}>
              {history[key] ? <Check size={15} strokeWidth={3}/> : 'MTWTFSS'[i]}
            </span>
          ))}
        </div>
        {active >= FLOWER_DAYS ? <Flower2 size={25} color="#AC4989" fill="#FFD1E6" aria-label="Weekly bloom earned"/> : <Star size={21} color="#B47800" fill="#FFDB70" aria-hidden="true"/>}
      </div>
      <p className="mt-2 text-xs font-bold">{active >= FLOWER_DAYS ? 'Your weekly flower bloomed!' : 'Play on 3 days to grow a flower.'}</p>
    </section>
  );
}
