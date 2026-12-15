/**
 * General Bible trivia: facts about the Bible and its people, places and events. Nothing doctrinal.
 * Counts and wording follow the NIV 1984 text in public/bible/niv1984.json (66 books).
 * `a` is the index of the right answer in `o`. `fact` is shown after answering.
 */
export interface TriviaQuestion {
  q: string;
  o: [string, string, string, string];
  a: number;
  fact?: string;
  /** The verse the question comes from, shown after answering. */
  ref?: string;
}

export const BIBLE_TRIVIA: TriviaQuestion[] = [
  // The book itself
  { q: 'How many books are in the NIV Bible?', o: ['39', '56', '66', '73'], a: 2, fact: '39 in the Old Testament and 27 in the New Testament.' },
  { q: 'How many books are in the Old Testament?', o: ['27', '39', '46', '66'], a: 1 },
  { q: 'How many books are in the New Testament?', o: ['12', '27', '39', '40'], a: 1 },
  { q: 'What is the first book of the Bible?', o: ['Exodus', 'Psalms', 'Genesis', 'Matthew'], a: 2 },
  { q: 'What is the last book of the Bible?', o: ['Jude', 'Revelation', 'Malachi', 'Acts'], a: 1 },
  { q: 'What is the first book of the New Testament?', o: ['Matthew', 'Mark', 'Acts', 'John'], a: 0 },
  { q: 'Which book has the most chapters?', o: ['Genesis', 'Isaiah', 'Psalms', 'Luke'], a: 2, fact: 'Psalms has 150 chapters.' },
  { q: 'Which chapter is the longest in the Bible?', o: ['Psalm 23', 'Psalm 119', 'Genesis 1', 'Isaiah 53'], a: 1, fact: 'Psalm 119 has 176 verses.' },
  { q: 'Which chapter is the shortest in the Bible?', o: ['Psalm 117', 'Psalm 1', 'Obadiah 1', 'Jude 1'], a: 0, fact: 'Psalm 117 has just 2 verses.' },
  { q: 'What is the shortest verse in the NIV?', o: ['"Jesus wept."', '"Pray continually."', '"God is love."', '"Rejoice always."'], a: 0, fact: 'John 11:35.' },
  { q: 'Which of these books has only one chapter?', o: ['Romans', 'James', 'Hebrews', 'Jude'], a: 3, fact: 'Obadiah, Philemon, 2 John, 3 John and Jude are the one-chapter books.' },
  { q: 'Which book of the Bible never mentions God by name in the NIV text?', o: ['Ruth', 'Esther', 'Jonah', 'Daniel'], a: 1 },
  { q: 'How many books of the New Testament open with the apostle Paul as the writer?', o: ['7', '9', '13', '21'], a: 2, fact: 'Romans through Philemon.' },
  { q: 'Which is the shortest of the four Gospels by number of verses?', o: ['Matthew', 'Mark', 'Luke', 'John'], a: 1, fact: 'Mark has 672 verses; Luke, the longest, has 1,146.' },
  { q: 'Which book comes right after Acts?', o: ['Romans', 'Hebrews', 'Galatians', 'James'], a: 0 },
  { q: 'Which two books both begin with the words "In the beginning"?', o: ['Genesis and John', 'Genesis and Matthew', 'Exodus and Luke', 'John and Revelation'], a: 0 },
  { q: 'Acts begins by mentioning an earlier book written to Theophilus. Which one?', o: ['Matthew', 'Mark', 'Luke', 'John'], a: 2 },
  { q: 'What language was most of the Old Testament originally written in?', o: ['Greek', 'Latin', 'Hebrew', 'Aramaic'], a: 2 },
  { q: 'What language was the New Testament originally written in?', o: ['Greek', 'Hebrew', 'Latin', 'Syriac'], a: 0 },
  { q: 'The first five books of the Bible are often called what?', o: ['The Gospels', 'The Law', 'The Prophets', 'The Epistles'], a: 1, fact: 'Genesis, Exodus, Leviticus, Numbers and Deuteronomy.' },
  // People
  { q: 'Who built the ark?', o: ['Moses', 'Noah', 'Abraham', 'Jonah'], a: 1 },
  { q: 'How long did it rain when the flood began?', o: ['7 days and nights', '12 days and nights', '40 days and nights', '100 days and nights'], a: 2 },
  { q: 'Where did the ark come to rest?', o: ['Mount Sinai', 'Mount Carmel', 'The mountains of Ararat', 'Mount Zion'], a: 2 },
  { q: 'Who lived the longest of anyone recorded in the Bible?', o: ['Adam', 'Noah', 'Methuselah', 'Abraham'], a: 2, fact: 'Methuselah lived 969 years.' },
  { q: 'Who was the first person to die in the Bible?', o: ['Adam', 'Abel', 'Enoch', 'Lamech'], a: 1 },
  { q: 'Who was Abraham\'s wife?', o: ['Rebekah', 'Rachel', 'Sarah', 'Leah'], a: 2 },
  { q: 'Who was Jacob\'s twin brother?', o: ['Esau', 'Isaac', 'Laban', 'Ishmael'], a: 0 },
  { q: 'How many sons did Jacob have?', o: ['7', '10', '12', '14'], a: 2 },
  { q: 'Which of Jacob\'s sons was sold by his brothers into Egypt?', o: ['Benjamin', 'Judah', 'Reuben', 'Joseph'], a: 3 },
  { q: 'Who led the Israelites out of Egypt?', o: ['Joshua', 'Aaron', 'Moses', 'Samuel'], a: 2 },
  { q: 'Who led Israel when the walls of Jericho fell?', o: ['Joshua', 'Gideon', 'Caleb', 'Samson'], a: 0 },
  { q: 'Which strong man lost his power when his hair was cut?', o: ['Gideon', 'Samson', 'Goliath', 'Saul'], a: 1 },
  { q: 'Who was Naomi\'s daughter-in-law who went with her to Bethlehem?', o: ['Esther', 'Ruth', 'Deborah', 'Hannah'], a: 1 },
  { q: 'Who was the first king of Israel?', o: ['David', 'Solomon', 'Saul', 'Samuel'], a: 2 },
  { q: 'Who defeated Goliath?', o: ['Saul', 'Jonathan', 'David', 'Joab'], a: 2 },
  { q: 'Which king is known for asking God for wisdom and building the temple?', o: ['David', 'Solomon', 'Hezekiah', 'Josiah'], a: 1 },
  { q: 'Which prophet went up to heaven in a whirlwind?', o: ['Elijah', 'Isaiah', 'Jeremiah', 'Ezekiel'], a: 0 },
  { q: 'Who was thrown into the lions\' den?', o: ['Daniel', 'Shadrach', 'Jeremiah', 'Elisha'], a: 0 },
  { q: 'Which queen risked her life to speak up for her people before the king?', o: ['Ruth', 'Esther', 'Jezebel', 'Bathsheba'], a: 1 },
  { q: 'Which prophet was swallowed by a great fish?', o: ['Jonah', 'Hosea', 'Amos', 'Micah'], a: 0 },
  { q: 'Whose donkey spoke to him?', o: ['Balaam', 'Gideon', 'Nehemiah', 'Elisha'], a: 0 },
  { q: 'Which disciple was a tax collector before following Jesus?', o: ['Peter', 'Thomas', 'Matthew', 'Andrew'], a: 2 },
  { q: 'Which disciple said he would not believe until he saw the nail marks?', o: ['Philip', 'Thomas', 'Bartholomew', 'James'], a: 1 },
  { q: 'Which short man climbed a sycamore-fig tree to see Jesus?', o: ['Zacchaeus', 'Nicodemus', 'Bartimaeus', 'Lazarus'], a: 0 },
  { q: 'How many disciples did Jesus choose as his closest twelve?', o: ['7', '10', '12', '70'], a: 2 },
  { q: 'For how many silver coins did Judas agree to hand Jesus over?', o: ['10', '30', '50', '100'], a: 1 },
  { q: 'Who was chosen by lot to take Judas\'s place among the apostles?', o: ['Barnabas', 'Matthias', 'Silas', 'Timothy'], a: 1 },
  { q: 'What was Saul also called?', o: ['Paul', 'Peter', 'Philip', 'Stephen'], a: 0 },
  // Places and events
  { q: 'In which garden were Adam and Eve placed?', o: ['Gethsemane', 'Eden', 'Carmel', 'Gilead'], a: 1 },
  { q: 'What happened to the tower in the city of Babel?', o: ['It burned down', 'People stopped building it when their languages were confused', 'It was finished in a year', 'It fell in an earthquake'], a: 1 },
  { q: 'On which mountain did Moses receive the Law?', o: ['Mount Sinai', 'Mount Hermon', 'Mount Tabor', 'Mount Nebo'], a: 0 },
  { q: 'Which sea did the Israelites cross as they fled Egypt?', o: ['The Dead Sea', 'The Red Sea', 'The Sea of Galilee', 'The Mediterranean'], a: 1 },
  { q: 'How many plagues struck Egypt?', o: ['7', '10', '12', '40'], a: 1 },
  { q: 'In which town was Jesus born?', o: ['Nazareth', 'Jerusalem', 'Bethlehem', 'Capernaum'], a: 2 },
  { q: 'Where was Jesus\' first miracle in John\'s Gospel, turning water into wine?', o: ['Cana', 'Jericho', 'Bethany', 'Nain'], a: 0, fact: 'At a wedding in Cana in Galilee.' },
  { q: 'How much food did the boy bring when Jesus fed the crowd in John 6?', o: ['Five loaves and two fish', 'Seven loaves and a few fish', 'Twelve loaves', 'Two loaves and five fish'], a: 0 },
  { q: 'Where did the disciples first get called Christians?', o: ['Jerusalem', 'Antioch', 'Rome', 'Corinth'], a: 1 },
  { q: 'On which island was John when he received the Revelation?', o: ['Crete', 'Cyprus', 'Patmos', 'Malta'], a: 2 },
  { q: 'How many churches receive letters in Revelation 2 and 3?', o: ['3', '5', '7', '12'], a: 2 },
];
