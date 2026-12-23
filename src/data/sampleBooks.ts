import type { Book } from '../types/book';
import { paginateChaptersWithToc, SHELF_CONFIG } from '../utils/pagination';

interface RawBookSpec {
  id: string;
  title: string;
  subtitle?: string;
  author: string;
  year?: string;
  spineColor: string;
  textColor: string;
  accentColor: string;
  height: number;
  thickness: number;
  depth: number;
  shelfIndex: 0 | 1;
  chapters: Array<{ title: string; content: string }>;
}

const RAW_BOOKS: RawBookSpec[] = [
  {
    id: 'architecture-of-quiet',
    title: 'The Architecture of Quiet',
    subtitle: 'Notes on Space, Daylight, and Stillness',
    author: 'Elena Lindqvist',
    year: '2021',
    spineColor: '#2d3033',
    textColor: '#f1eadc',
    accentColor: '#c9b086',
    height: 0.88,
    thickness: 0.21,
    depth: 0.58,
    shelfIndex: 0,
    chapters: [
      {
        title: 'I. Thresholds of Silence',
        content: `Every room carries a quiet geometry long before a chair is placed or a curtain is drawn. When morning light crosses a plaster wall at a low angle, it reveals the hand of the builder, the patience of drying lime, and the gentle rhythm of grain inside pale oak floorboards.

We often mistake emptiness for absence, yet architectural stillness is anything but blank. It is an active frame composed of proportion, acoustic softness, and honest materials. A low ceiling invites conversation and warmth; a tall north window grants the mind room to wander without glare.

In northern workshops and monastic libraries alike, silence was treated as a structural material. Thick masonry dampened the rush of the street, while cedar shelves and wool runners absorbed the sharp edge of footsteps. What remained was a calm interior climate where thought could settle like dust in a sunbeam.`,
      },
      {
        title: 'II. Oak, Lime & Linen',
        content: `Natural surfaces age with grace because they remember touch. Unlacquered oak darkens slightly along the front edge of a reading desk where forearms rest year after year. Brass pulls brighten where fingers turn them toward the latch.

Synthetic finishes promise permanence yet deny time; the moment a glossy laminate scratches, it feels damaged. By contrast, waxed timber, woven linen, and matte stone soften into patina. Their small imperfections reassure us that a room is lived in rather than staged.

When arranging a shelf beside a desk, allow air to remain between groups of objects. A row of books needs breathing room so the eye may pause on a spine, read a serif title, and reach instinctively without clutter pulling at the peripheral view.`,
      },
      {
        title: 'III. Daylight as Measure',
        content: `Artificial bulbs flatten the hour. Daylight measures it faithfully. From the cool silver blue of six in the morning to the amber slant of late afternoon, a well-placed window turns ordinary reading into a slow dialogue with the weather.

Place your desk perpendicular to the glass rather than facing straight into brightness. Light grazing from the side illuminates the fibers of paper and reduces eye strain across long chapters. Shadows cast softly behind a stack of notebooks remind us of depth, grounding every surface in quiet clarity.`,
      },
    ],
  },
  {
    id: 'walden',
    title: 'Walden',
    subtitle: 'Or, Life in the Woods',
    author: 'Henry David Thoreau',
    year: '1854',
    spineColor: '#4c6151',
    textColor: '#f4efe6',
    accentColor: '#c9d4c2',
    height: 0.82,
    thickness: 0.24,
    depth: 0.56,
    shelfIndex: 0,
    chapters: [
      {
        title: 'Where I Lived',
        content: `I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.

I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary. I wanted to live deep and suck out all the marrow of life, to live so sturdily and Spartan-like as to put to route all that was not life.

Simplicity, simplicity, simplicity! I say, let your affairs be as two or three, and not a hundred or a thousand; instead of a million count half a dozen, and keep your accounts on your thumb-nail.`,
      },
      {
        title: 'Reading',
        content: `With a little more deliberation in the choice of their pursuits, all men would perhaps become essentially students and observers, for certainly their nature and destiny are interesting to all alike.

Books are the treasured wealth of the world and the fit inheritance of generations and nations. Books, the oldest and the best, stand naturally and rightfully on the shelves of every cottage. They have no cause of their own to plead, but while they enlighten and sustain the reader his common sense will not refuse them.

To read well, that is, to read true books in a true spirit, is a noble exercise, and one that will task the reader more than any exercise which the customs of the day esteem.`,
      },
      {
        title: 'Solitude',
        content: `This is a delicious evening, when the whole body is one sense, and imbibes delight through every pore. I go and come with a strange liberty in Nature, a part of herself. As I walk along the stony shore of the pond in my shirt-sleeves, though it is cool as well as cloudy and windy, all the elements are unusually congenial to me.

I find it wholesome to be alone the greater part of the time. To be in company, even with the best, is soon wearisome and dissipating. I love to be alone. I never found the companion that was so companionable as solitude.`,
      },
    ],
  },
  {
    id: 'on-typography',
    title: 'On Typography',
    subtitle: 'Proportion, Margin, and Voice',
    author: 'Martin Bringhurst',
    year: '2018',
    spineColor: '#ebe3d5',
    textColor: '#2d2823',
    accentColor: '#9c8669',
    height: 0.90,
    thickness: 0.17,
    depth: 0.59,
    shelfIndex: 0,
    chapters: [
      {
        title: '1. The Texture of a Page',
        content: `Good typography exists to honor content. Like a crystal goblet filled with dark wine, a finely set book disappears into the pleasure of reading. You do not pause to admire the kerning of a vowel while lost in a sentence; you simply feel the steadiness of the author's breath.

A line measure of roughly forty-five to seventy characters allows the eye to glide smoothly across the width of the leaf and return without losing its vertical home. Too wide a line tires the neck; too narrow a column fractures phrases into choppy fragments.

Leading — the silent air laid between horizontal lines — carries just as much semantic weight as the ink itself. Tightly stacked letters shout. Generously leaded serif lines speak at an unhurried human pace.`,
      },
      {
        title: '2. Margins & Gutter',
        content: `Margins are not wasted paper. They are the cushion where thumbs hold a volume open without masking a single syllable, and the luminous frame that separates printed thought from the grain of a wooden table.

In classical book design, the inner margin rests slightly narrower than the outer margin so that when left and right pages lie flat together, the two inner spaces merge visually into one harmonious channel across the binding.

The bottom margin, deepest of all, anchors the text block gently upward so the eye perceives balance rather than sag. Every proportion echoes simple ratios borrowed from architecture and music.`,
      },
    ],
  },
  {
    id: 'meditations',
    title: 'Meditations',
    subtitle: 'Personal Notebooks of Reflection',
    author: 'Marcus Aurelius',
    year: '180 AD',
    spineColor: '#9e4c38',
    textColor: '#f7efe3',
    accentColor: '#e2c49e',
    height: 0.77,
    thickness: 0.22,
    depth: 0.55,
    shelfIndex: 0,
    chapters: [
      {
        title: 'Book Four',
        content: `Men seek retreats for themselves, houses in the country, sea-shores, and mountains; and thou too art wont to desire such things very much. But this is altogether a mark of the most common sort of men, for it is in thy power whenever thou shalt choose to retire into thyself.

For nowhere either with more quiet or more freedom from trouble does a man retire than into his own soul, particularly when he has within him such thoughts that by looking into them he is immediately in perfect tranquillity.

Remember how short life is, and spend what remains without haste or bitterness. When you wake in the morning, tell yourself: the people I deal with today may be hurried or distracted, yet I carry my own steadiness with me.`,
      },
      {
        title: 'Book Five',
        content: `In the morning when thou risest unwillingly, let this thought be present — I am rising to the work of a human being. Why then am I dissatisfied if I am going to do the things for which I exist and for which I was brought into the world?

Look well into thyself; there is a source of strength which will always spring up if thou wilt always look. What stands in the way becomes the way, when met with composure and quiet resolve.

The happiness of your life depends upon the quality of your thoughts; therefore, guard accordingly, and take care that you entertain no notions unsuitable to virtue and reasonable nature.`,
      },
    ],
  },
  {
    id: 'botanical-studies',
    title: 'Botanical Studies',
    subtitle: 'Pressed Leaves & Field Sketches',
    author: 'Clara Vermeer',
    year: '2016',
    spineColor: '#6d724c',
    textColor: '#f4f0e4',
    accentColor: '#d7cfa8',
    height: 0.85,
    thickness: 0.19,
    depth: 0.57,
    shelfIndex: 0,
    chapters: [
      {
        title: 'Pressed Specimens',
        content: `To dry a fern frond between sheets of heavy cotton rag is to trade color for line. Once moisture withdraws over three quiet weeks beneath a stack of folios, chlorophyll softens into sage, umber, and dry straw, revealing the exact lace of every vein.

Field notebooks reward slow walking. When one stops to observe the serrated edge of a beech leaf or the spiral order of pine needles along a twig, familiar parkland turns inexhaustibly intricate.

Date each entry in graphite, recording not merely the Latin binomial but the slant of light, the dampness of moss underfoot, and the hour when birds fell still along the ridge.`,
      },
      {
        title: 'Seasonal Rhythm',
        content: `In early spring, silver willow catkins catch the low breeze long before oaks unfurl their pale copper shoots. Mid-summer belongs to deep chlorophyll shade and the sharp scent of crushed thyme warmed by limestone.

Autumn strips back canopy ornament to reveal honest structural branching. Then winter grants the clearest study of all: dark ink silhouettes drafted cleanly against overcast skies, reminding the careful eye that form endures beneath foliage.`,
      },
    ],
  },
  {
    id: 'elements-of-light',
    title: 'The Elements of Light',
    subtitle: 'Optics in Art & Domestic Spaces',
    author: 'Soren Halvorsen',
    year: '2020',
    spineColor: '#3f5467',
    textColor: '#f2efe9',
    accentColor: '#c3d0dc',
    height: 0.80,
    thickness: 0.25,
    depth: 0.56,
    shelfIndex: 0,
    chapters: [
      {
        title: 'Soft Diffusion',
        content: `Hard light carves; diffused light cradles. When sunlight passes through sheer unbleached linen or reflects gently off a pale plaster wall, shadows lose their jagged boundaries and melt into soft gradients that reveal form without harshness.

Dutch painters understood this intimacy better than anyone. A single tall casement window turned an ordinary wooden table, an earthenware pitcher, and a folded letter into quiet theater.

Consider bounce before intensity. Adding a warm reflective surface across from a cool window lifts the shadowed side of objects naturally, preserving both clarity and peacefulness.`,
      },
      {
        title: 'Color Temperature',
        content: `No white wall is truly neutral. At noon beneath clear skies it tilts cool porcelain; by dusk it drinks amber warmth from the horizon. Materials respond faithfully: pale oak glows honeyed in evening tungsten while muted slate spines deepen into serene velvet.

Good interiors let these shifts unfold unforced. Rather than flooding every corner with uniform overhead brightness, layer modest pools of warm task light where hands work and books lie open.`,
      },
    ],
  },
  {
    id: 'japanese-minimalism',
    title: 'Japanese Minimalism',
    subtitle: 'Ma, Wabi, and Honest Timber',
    author: 'Kenji Takahashi',
    year: '2019',
    spineColor: '#d0c4af',
    textColor: '#312a22',
    accentColor: '#8d7b63',
    height: 0.86,
    thickness: 0.20,
    depth: 0.58,
    shelfIndex: 1,
    chapters: [
      {
        title: 'The Concept of Ma',
        content: `Ma is often translated simply as empty space, yet it feels closer to a poised pause in music. Without the rest between notes, melody collapses into noise. Without bare plaster flanking a wooden shelf, objects crowd one another until none can truly be seen.

In traditional joinery, cedar beams meet without nails, locked together through patient angles carved by hand planes. That invisible integrity radiates outward as calm. You sense immediately when things fit as they ought.

Apply ma to your desk: clear away everything unrelated to the chapter before you. Leave only timber grain, open paper, and a quiet cup.`,
      },
      {
        title: 'Imperfect Beauty',
        content: `Wabi-sabi invites us to cherish modest, weathered things: the faint crazing of a stoneware glaze, a soft fold in linen cloth, the slight warp of a well-read hardcover spine.

Perfection often keeps us at a distance, fearful of leaving a mark. Honest wear welcomes us closer. Each faint crease along the margin of a beloved book testifies to evenings well spent.`,
      },
    ],
  },
  {
    id: 'pride-and-prejudice',
    title: 'Pride and Prejudice',
    subtitle: 'A Novel of Manners & Wit',
    author: 'Jane Austen',
    year: '1813',
    spineColor: '#69343d',
    textColor: '#f6ede4',
    accentColor: '#dbbda2',
    height: 0.81,
    thickness: 0.27,
    depth: 0.56,
    shelfIndex: 1,
    chapters: [
      {
        title: 'Chapter I',
        content: `It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.

However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters.

"My dear Mr. Bennet," said his lady to him one day, "have you heard that Netherfield Park is let at last?"

Mr. Bennet replied that he had not. "But it is," returned she; "for Mrs. Long has just been here, and she told me all about it."`,
      },
      {
        title: 'Chapter II',
        content: `Mr. Bennet was among the earliest of those who waited on Mr. Bingley. He had always intended to visit him, though to the last always assuring his wife that he should not go; and till the evening after the visit was paid she had no knowledge of it.

It was then disclosed in the following manner. Observing his second daughter employed in trimming a hat, he suddenly addressed her with: "I hope Mr. Bingley will like it, Lizzy."

"We are not in a way to know what Mr. Bingley likes," said her mother resentfully, "since we are not to visit."

"But you forget, mamma," said Elizabeth, "that we shall meet him at the assemblies, and that Mrs. Long promised to introduce him."`,
      },
    ],
  },
  {
    id: 'letters-from-a-stoic',
    title: 'Letters from a Stoic',
    subtitle: 'Epistles to Lucilius',
    author: 'Seneca',
    year: '65 AD',
    spineColor: '#b38740',
    textColor: '#251e14',
    accentColor: '#f2dfb8',
    height: 0.76,
    thickness: 0.20,
    depth: 0.54,
    shelfIndex: 1,
    chapters: [
      {
        title: 'Letter II — On Discursiveness',
        content: `Judging by what you write me, and by what I hear, I am forming a good opinion regarding your future. You do not run hither and thither and distract yourself by changing your abode; for such restlessness is the sign of a disordered spirit.

Be careful, however, lest this reading of many authors and books of every sort may tend to make you discursive and unsteady. You must linger among a limited number of master thinkers, and digest their works, if you would derive ideas which shall win firm hold in your mind.

Everywhere means nowhere. Food does no good and is not assimilated into the body if it leaves the stomach as soon as it is eaten; nothing hinders a cure so much as frequent change of medicine.`,
      },
      {
        title: 'Letter I — On Saving Time',
        content: `Continue to act thus, my dear Lucilius — set yourself free for your own sake; gather and save your time, which till lately has been forced from you, or filched away, or has merely slipped from your hands.

Hold every hour in your grasp. Lay hold of today's task, and you will not need to depend so much upon tomorrow's. While we are postponing, life speeds by.

Nothing, Lucilius, is ours, except time. We were entrusted by nature with the ownership of this single thing, so fleeting and slippery that anyone who will can oust us from possession.`,
      },
    ],
  },
  {
    id: 'alice-wonderland',
    title: "Alice's Adventures",
    subtitle: 'In Wonderland',
    author: 'Lewis Carroll',
    year: '1865',
    spineColor: '#2a3852',
    textColor: '#f3ebd8',
    accentColor: '#c9b37c',
    height: 0.84,
    thickness: 0.22,
    depth: 0.57,
    shelfIndex: 1,
    chapters: [
      {
        title: 'Down the Rabbit-Hole',
        content: `Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it, "and what is the use of a book," thought Alice, "without pictures or conversations?"

So she was considering in her own mind (as well as she could, for the hot day made her feel very sleepy and stupid), whether the pleasure of making a daisy-chain would be worth the trouble of getting up and picking the daisies, when suddenly a White Rabbit with pink eyes ran close by her.

There was nothing so very remarkable in that; nor did Alice think it so very much out of the way to hear the Rabbit say to itself, "Oh dear! Oh dear! I shall be late!"`,
      },
      {
        title: 'The Pool of Tears',
        content: `"Curiouser and curiouser!" cried Alice (she was so much surprised, that for the moment she quite forgot how to speak good English); "now I'm opening out like the largest telescope that ever was! Good-bye, feet!"

Just then her head struck against the roof of the hall: in fact she was now more than nine feet high, and she at once took up the little golden key and hurried off to the garden door.

Poor Alice! It was as much as she could do, lying down on one side, to look through into the garden with one eye; but to get through was more hopeless than ever: she sat down and began to cry again.`,
      },
    ],
  },
  {
    id: 'craft-and-form',
    title: 'Craft & Form',
    subtitle: 'Essays on Everyday Objects',
    author: 'Nora Lindholm',
    year: '2022',
    spineColor: '#9c7b6a',
    textColor: '#f6f1ea',
    accentColor: '#e0cfc3',
    height: 0.79,
    thickness: 0.18,
    depth: 0.55,
    shelfIndex: 1,
    chapters: [
      {
        title: 'Honest Joinery',
        content: `Well-made tools carry a quiet moral clarity: nothing is disguised, nothing is fragile for the sake of spectacle. Pick up a balanced ceramic cup or a linen-bound notebook and your fingers immediately recognize the care invested in every curve.

Designing fewer, better objects requires patience. It asks the maker to remove clever flourishes until only what serves the hand and honors the eye remains.

Across centuries, the open codex remains one of humanity's most gracious inventions — quiet, self-contained, luminous under ordinary daylight, waiting peacefully until a reader draws it across the table.`,
      },
    ],
  },
];

function layoutInitialBooks(): Book[] {
  const usableMinX =
    -SHELF_CONFIG.width / 2 + SHELF_CONFIG.sideThickness + SHELF_CONFIG.innerPadding;

  const cursorX: Record<0 | 1, number> = {
    0: usableMinX + 0.08,
    1: usableMinX + 0.12,
  };

  return RAW_BOOKS.map((spec) => {
    const tier = spec.shelfIndex;
    const centerX = cursorX[tier] + spec.thickness / 2;
    cursorX[tier] += spec.thickness + SHELF_CONFIG.bookGap;

    const centerY = SHELF_CONFIG.tiersY[tier] + spec.height / 2;
    const centerZ = SHELF_CONFIG.bookZOffset;

    const { pages, chapters } = paginateChaptersWithToc(spec.chapters, 'editorial');

    return {
      id: spec.id,
      title: spec.title,
      subtitle: spec.subtitle,
      author: spec.author,
      year: spec.year,
      spineColor: spec.spineColor,
      textColor: spec.textColor,
      accentColor: spec.accentColor,
      coverImageUrl: null,
      height: spec.height,
      thickness: spec.thickness,
      depth: spec.depth,
      bayIndex: 0,
      shelfIndex: tier,
      slotPosition: [centerX, centerY, centerZ],
      pages,
      chapters,
      rawChapters: spec.chapters,
      source: 'sample',
    };
  });
}

export const INITIAL_BOOKS: Book[] = layoutInitialBooks();
