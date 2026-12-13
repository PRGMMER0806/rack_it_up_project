import type { TopicGraph } from '../../types';
import { buildCrosswordPuzzle } from '../crossword-builder';

export const personalFinanceTopic: TopicGraph = {
  id: 'personal-finance-investing',
  title: 'Personal Finance & Investing',
  subtitle: 'Cashflow resilience, compounding math, diversification, tax efficiency, and calm decision-making',
  category: 'Life & Economics',
  estimatedHours: 4.5,
  nodes: [
    {
      id: 'pf-cashflow',
      title: 'Cashflow & Intentional Budgeting',
      cluster: 'Cashflow & Resilience',
      layer: 0,
      summary: 'Mapping inflows, fixed commitments, and savings rate before optimizing investments.',
      difficulty: 'beginner',
      relatedKeywords: ['budget', 'cashflow', 'savings rate', 'expenses', 'income'],
      subtopics: [
        {
          id: 'pf-savings-rate',
          title: 'Savings Rate as the Primary Lever',
          estimatedMinutes: 7,
          keyTakeaways: [
            'Savings rate (`(Income - Spending) / Income`) accelerates freedom faster than chasing marginal return tweaks.',
            'Automating savings on payday removes monthly willpower friction.',
          ],
          byLevel: {
            beginner: {
              summary: 'Paying your future self first instead of saving "whatever is left over."',
              coreIdea:
                'Track 3 buckets: fixed essentials, intentional fun, and automatic future savings. Even a modest steady savings rate outperforms stressful penny-pinching bursts.',
              analogy: 'Setting aside rain barrel water first rather than hoping puddles remain after watering the lawn.',
              visualMentalModel: 'Paycheck -> [Auto-Save %] + [Essentials] + [Guilt-Free Flexible]',
              handsOnExample:
                'Compute your current monthly savings rate and test raising automated transfers by 2% after your next raise.',
              firstPrinciplesNote:
                'High savings rates simultaneously lower required living expenses and expand capital invested.',
              pitfalls: ['Tracking every $3 coffee while ignoring giant fixed housing/car commitments.'],
              checkQuestion: 'Why do big fixed costs matter more than occasional small treats?',
            },
            intermediate: {
              summary: 'Fixed vs. variable flexibility and lifestyle creep control.',
              coreIdea:
                'Keeping fixed commitments lean preserves adaptability during career pivots or downturns, while pre-committing half of future raises prevents silent lifestyle inflation.',
              analogy: 'A nimble sailboat with low ballast adjusts cleanly when wind shifts.',
              visualMentalModel: 'Fixed Ratio <= 50-60% -> High Resilience Margin.',
              handsOnExample:
                'Audit recurring annual subscriptions and build sinking funds for irregular car/home maintenance.',
              firstPrinciplesNote:
                'Sinking funds convert predictable lumpy annual expenses into smooth monthly cashflows.',
              pitfalls: ['Treating predictable annual insurance or travel costs as "unexpected emergencies."'],
              checkQuestion: 'How does a sinking fund protect your emergency fund?',
            },
            advanced: {
              summary: 'Sequence-of-savings math and early-career human capital.',
              coreIdea:
                'Early in a career, absolute portfolio size is small—meaning net savings contributions dwarf investment return volatility. Later, asset allocation dominates.',
              analogy: 'Early on, you fill the snowbank with a shovel; later, compound returns roll the giant snowball.',
              visualMentalModel: 'Early: Contributions >> Returns | Late: Returns >> Contributions.',
              handsOnExample:
                'Compare +3% savings rate vs +1% portfolio return on a 5-year starter portfolio.',
              firstPrinciplesNote:
                'Savings rate governs both accumulation velocity and replacement-income target denominator.',
              pitfalls: ['Obsessing over basis points of alpha while leaving cashflow leaks unaddressed.'],
              checkQuestion: 'Why does savings rate beat investment return selection during early accumulation?',
            },
          },
        },
      ],
    },
    {
      id: 'pf-emergency-buffer',
      title: 'Emergency Buffers & High-Interest Debt',
      cluster: 'Cashflow & Resilience',
      layer: 1,
      summary: 'Protecting downside risk with liquid reserves and eliminating compounding debt drag.',
      difficulty: 'beginner',
      relatedKeywords: ['emergency fund', 'liquidity', 'apr', 'debt', 'avalanche', 'snowball'],
      subtopics: [
        {
          id: 'pf-liquidity-debt',
          title: 'Liquidity Cushions & Debt Paydown Math',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Liquid 3–6 month emergency funds stop temporary shocks from forcing high-interest debt or panic asset sales.',
            'Paying off 20% APR credit card debt delivers a guaranteed 20% risk-free return.',
          ],
          byLevel: {
            beginner: {
              summary: 'Building a safety trampoline before climbing higher on the investment ladder.',
              coreIdea:
                'An emergency fund in a safe, liquid high-yield savings account prevents a broken appliance or job gap from forcing you to sell stocks at a loss.',
              analogy: 'Carrying a spare tire doesn’t make the car faster, it keeps a flat from ending the road trip.',
              visualMentalModel: 'Starter Buffer -> Crush High-APR Debt -> Full 3–6 Mo Buffer -> Invest.',
              handsOnExample:
                'Compare Debt Avalanche (highest APR first—cheapest mathematically) vs. Snowball (smallest balance first—motivation boost).',
              firstPrinciplesNote:
                'Avoiding forced selling preserves the long-term compounding horizon of risk assets.',
              pitfalls: ['Investing your emergency reserve in volatile stocks that could drop 30% right when income drops.'],
              checkQuestion: 'Why shouldn’t an emergency fund sit in volatile equities?',
            },
            intermediate: {
              summary: 'Sizing buffers to income stability and guaranteed-return arbitrage.',
              coreIdea:
                'Stable dual-income households may thrive on 3 months liquid reserves; variable freelancers often benefit from 6–9 months. Compare after-tax guaranteed debt APR against expected risk-adjusted returns.',
              analogy: 'Bigger ships or unpredictable seas call for extra lifeboats.',
              visualMentalModel: 'After-Tax Debt APR vs Expected Risk-Free Yield -> Clear priority order.',
              handsOnExample:
                'Build a priority waterfall separating >8% debt ahead of taxable brokerage contributions.',
              firstPrinciplesNote:
                'Debt payoff returns are deterministic and tax-free, unlike risky equity expectations.',
              pitfalls: ['Keeping large idle cash sitting at 0.01% checking interest while carrying revolving card balances.'],
              checkQuestion: 'Why is paying down a 19% APR loan equivalent to a risk-free 19% after-tax return?',
            },
            advanced: {
              summary: 'Liquidity tiers and opportunity-cost optimization.',
              coreIdea:
                'Tiered liquidity blends instant cash (1 month), T-bill/money-market ladders (2–5 months), and low-correlation credit lines only as last-resort backup.',
              analogy: 'Keeping pocket cash for today and fast short-term treasuries right behind it.',
              visualMentalModel: 'Tier 1 Instant Checking -> Tier 2 HYSA/T-Bills -> Tier 3 Long-Term Assets.',
              handsOnExample:
                'Structure a 4-week rolling T-bill ladder when state/local tax exemptions favor treasuries over HYSAs.',
              firstPrinciplesNote:
                'Liquidity premia compensate investors for matching instrument duration to liability horizon.',
              pitfalls: ['Over-hoarding cash at 50%+ of net worth out of fear, sacrificing decades of real growth.'],
              checkQuestion: 'What is the hidden cost of holding way more cash than needed for true emergencies?',
            },
          },
        },
      ],
    },
    {
      id: 'pf-compounding',
      title: 'Exponential Compounding & Time Horizon',
      cluster: 'Compounding & Markets',
      layer: 1,
      summary: 'Why time-in-market multiplies wealth exponentially—and why fees compound against you too.',
      difficulty: 'beginner',
      relatedKeywords: ['compound', 'exponential', 'rule of 72', 'expense ratio', 'time'],
      subtopics: [
        {
          id: 'pf-rule-of-72',
          title: 'Compounding Math, Rule of 72 & Fee Drag',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Compounding earns returns *on past returns*: `FV = P * (1 + r)^t`.',
            'Rule of 72 estimates doubling time: `72 / annual_return_%`.',
            'Even a 1% annual fee compounds into tens of percent lost over 30 years.',
          ],
          byLevel: {
            beginner: {
              summary: 'Snowballs growing bigger every turn—and tiny leaks costing fortunes over decades.',
              coreIdea:
                'At 7% growth, money roughly doubles every 10 years (`72 / 7`). Starting 10 years earlier often beats contributing twice as much later.',
              analogy: 'Planting a fruit tree in your 20s gives decades of harvests compared to buying mature trees later.',
              visualMentalModel: 'Year 10: 2x  ->  Year 20: 4x  ->  Year 30: 8x  ->  Year 40: 16x!',
              handsOnExample:
                'Test Rule of 72: how long does money take to double at 6% vs 9%?',
              firstPrinciplesNote:
                'Exponent `t` dominates linear contribution scaling over multi-decade horizons.',
              pitfalls: ['Ignoring a "small" 1.5% annual advisory/fund fee that erodes ~35% of final 30-year wealth.'],
              checkQuestion: 'Roughly how many years does money take to double at 8% annual return?',
            },
            intermediate: {
              summary: 'Arithmetic vs. geometric (CAGR) returns and volatility drag.',
              coreIdea:
                'Losing 50% requires a +100% gain just to break even! Average (arithmetic) returns overstate actual multi-year wealth growth (`CAGR`) whenever volatility is high.',
              analogy: 'Climbing up 50% on a $100 step puts you at $150; dropping 50% puts you at $75—not $100!',
              visualMentalModel: 'CAGR ≈ Mean_Return - (Variance / 2)',
              handsOnExample:
                'Compare `+30%, -30%` (net -9%) against steady `+0%, +0%`.',
              firstPrinciplesNote:
                'Logarithmic wealth growth rewards lower variance for a given expected return.',
              pitfalls: ['Marketing brochures quoting average annual returns instead of true compound CAGR.'],
              checkQuestion: 'Why does +50% followed by -50% end below where you started?',
            },
            advanced: {
              summary: 'Real vs. nominal compounding and sequence-of-returns risk.',
              coreIdea:
                'While accumulation tolerates order of returns, early retirement withdrawals reverse sequence vulnerability—poor returns in years 1–5 of drawdown deplete principal permanently.',
              analogy: 'Harvesting aggressively during a spring drought leaves fewer seeds for future summers.',
              visualMentalModel: 'Accumulation (DCA loves dips) vs Decumulation (Early crashes hurt most).',
              handsOnExample:
                'Stress-test a withdrawal glidepath with a 2-year cash/bond buffer during downturns.',
              firstPrinciplesNote:
                'Path dependence appears immediately once non-zero cashflows cross the portfolio boundary.',
              pitfalls: ['Projecting linear average returns onto withdrawal plans without Monte Carlo or historical crash stress tests.'],
              checkQuestion: 'Why does sequence-of-returns risk matter far more at retirement than at age 25?',
            },
          },
        },
      ],
    },
    {
      id: 'pf-inflation',
      title: 'Inflation & Purchasing Power',
      cluster: 'Compounding & Markets',
      layer: 1,
      summary: 'Measuring real returns after inflation so savings don’t silently shrink in buying power.',
      difficulty: 'beginner',
      relatedKeywords: ['inflation', 'real return', 'nominal', 'cpi', 'purchasing power'],
      subtopics: [
        {
          id: 'pf-real-vs-nominal',
          title: 'Nominal vs. Real Returns',
          estimatedMinutes: 7,
          keyTakeaways: [
            'Real return ≈ Nominal return minus Inflation (`(1 + r_nom)/(1 + i) - 1`).',
            'Cash sitting under a mattress loses real purchasing power every year.',
          ],
          byLevel: {
            beginner: {
              summary: 'Why $100 buys less groceries in 20 years than it does today.',
              coreIdea:
                'If your bank pays 2% interest while prices rise 3%, your dollar count grew—but you can actually buy *less* stuff. Productive assets help outpace rising costs.',
              analogy: 'Walking slowly up a downward-moving escalator—you have to outpace the belt just to move forward.',
              visualMentalModel: 'Real Growth ≈ Portfolio Return % - Inflation %',
              handsOnExample:
                'Calculate buying power of $10,000 sitting at 0% interest across 20 years of 3% inflation (~$5,537 in today’s goods).',
              firstPrinciplesNote:
                'Financial goals are denominated in real goods and services, not nominal currency units.',
              pitfalls: ['Viewing "no loss of dollars" in cash as zero risk over 20-year horizons.'],
              checkQuestion: 'If an account earns 4% and inflation is 3%, what is the approximate real return?',
            },
            intermediate: {
              summary: 'Exact Fisher equation and inflation-hedged instruments.',
              coreIdea:
                'Equities reflect nominal revenue pricing power over the long run, while TIPS/I-Bonds explicitly index principal or yield to CPI for medium-term purchasing-power certainty.',
              analogy: 'Owning shares of the bakeries adjusts bread prices with inflation; holding fixed IOUs doesn’t.',
              visualMentalModel: '1 + r_real = (1 + r_nominal) / (1 + inflation)',
              handsOnExample:
                'Evaluate fixed-rate mortgage locks vs. adjustable rates under inflation uncertainty.',
              firstPrinciplesNote:
                'Fixed nominal bonds face dual duration and unexpected-inflation repricing risk.',
              pitfalls: ['Confusing temporary inflation spikes with permanent asset-class unsuitability.'],
              checkQuestion: 'Why do long-term fixed nominal bonds lose value when inflation rises unexpectedly?',
            },
            advanced: {
              summary: 'After-tax real returns and fiscal drag.',
              coreIdea:
                'Taxes apply to *nominal* interest and realized gains, creating hidden fiscal drag during high-inflation periods even when real pre-tax returns are modest.',
              analogy: 'Getting taxed on nominal height growth while measuring with a shrinking ruler.',
              visualMentalModel: 'r_after_tax_real ≈ (r_nominal * (1 - tax_rate)) - inflation',
              handsOnExample:
                'Check real after-tax yield of a 5% HYSA in a 30% marginal tax bracket under 3.5% inflation (`5%*0.7 - 3.5% = 0%`).',
              firstPrinciplesNote:
                'Tax-deferred and Roth wrappers shield compounding from nominal inflation taxation.',
              pitfalls: ['Evaluating bond or HYSA yields pre-tax and pre-inflation simultaneously.'],
              checkQuestion: 'Why does high inflation amplify the tax penalty on ordinary interest income?',
            },
          },
        },
      ],
    },
    {
      id: 'pf-index-funds',
      title: 'Index Funds & Diversification',
      cluster: 'Risk & Long-Term Strategy',
      layer: 2,
      summary: 'Owning broad slices of global businesses at low fees rather than betting on single stock needles.',
      difficulty: 'beginner',
      relatedKeywords: ['index fund', 'etf', 'diversification', 'expense ratio', 'sp500', 'total market'],
      subtopics: [
        {
          id: 'pf-owning-the-haystack',
          title: 'Low-Cost Index Funds & Uncompensated Risk',
          estimatedMinutes: 9,
          keyTakeaways: [
            'Diversification eliminates single-company blowup (idiosyncratic) risk without reducing expected market return.',
            'Low-cost broad index funds outperform most high-fee active funds over long periods.',
          ],
          byLevel: {
            beginner: {
              summary: 'Buying the whole haystack instead of hunting for one lucky needle.',
              coreIdea:
                'A single company can stumble or vanish, whereas a broad total-market index fund owns thousands of companies automatically for pennies per year in fees.',
              analogy: 'Owning a slice of the whole league rather than betting everything on one player staying uninjured.',
              visualMentalModel: '1 Stock = High Company Risk | Broad Index ETF = Smooth Market Participation.',
              handsOnExample:
                'Compare expense ratios: 0.04% index ETF ($4 per $10k/yr) vs. 1.00% active fund ($100 per $10k/yr).',
              firstPrinciplesNote:
                'Market skewness means a tiny fraction of big winners drives long-term index gains.',
              pitfalls: ['Thinking owning 5 tech stocks equals "diversified" across industries and geographies.'],
              checkQuestion: 'What kind of risk disappears when holding 500+ companies across sectors instead of 2?',
            },
            intermediate: {
              summary: 'Idiosyncratic vs. systematic risk and overlapping ETFs.',
              coreIdea:
                'Buying 6 funds that all hold the same mega-cap top 10 companies creates an illusion of diversification. True diversification mixes uncorrelated regions, caps, and asset classes.',
              analogy: 'Putting the same eggs into six identical baskets carried on the same bicycle.',
              visualMentalModel: 'Total Risk = Systematic (Market) + Idiosyncratic (Diversifiable to ~0).',
              handsOnExample:
                'Inspect fund overlap between S&P 500, Total US Market, and Nasdaq-100 ETFs.',
              firstPrinciplesNote:
                'Markets do not reward diversifiable single-firm risk with higher expected returns.',
              pitfalls: ['Chasing last year’s top-performing sector ETF right after a run-up.'],
              checkQuestion: 'Why does owning both an S&P 500 ETF and a Total US Market ETF double-weight large caps?',
            },
            advanced: {
              summary: 'Factor tilts, tracking error, and market-cap self-rebalancing.',
              coreIdea:
                'Market-cap-weighted indexes minimize turnover and tax drag automatically as winners grow naturally inside the portfolio.',
              analogy: 'A self-adjusting orchard that naturally keeps thriving trees while pruning failing ones gently.',
              visualMentalModel: 'Cap-Weight -> Zero Rebalance Turnover on Price Moves -> Ultra-Low Tax Drag.',
              handsOnExample:
                'Evaluate whether slight international/small-value factor tilts match your tracking-error patience.',
              firstPrinciplesNote:
                'Arithmetic of active management guarantees average active dollar trails low-cost market beta by fees.',
              pitfalls: ['Abandoning a factor tilt after 3 years of underperformance, locking in underperformance.'],
              checkQuestion: 'Why does a cap-weighted index fund generate so little taxable turnover?',
            },
          },
        },
      ],
    },
    {
      id: 'pf-asset-allocation',
      title: 'Asset Allocation & Rebalancing',
      cluster: 'Risk & Long-Term Strategy',
      layer: 2,
      summary: 'Balancing growth assets (equities) with stabilizers (bonds/cash) to match risk tolerance and horizon.',
      difficulty: 'intermediate',
      relatedKeywords: ['allocation', 'bonds', 'equities', 'rebalance', 'volatility', 'horizon'],
      subtopics: [
        {
          id: 'pf-allocation-rebalance',
          title: 'Stocks/Bonds Mix & Rules-Based Rebalancing',
          estimatedMinutes: 9,
          keyTakeaways: [
            'Asset allocation drives the majority of portfolio volatility and drawdown depth.',
            'Rebalancing mechanically sells whatever surged high and buys whatever dipped below target weight.',
          ],
          byLevel: {
            beginner: {
              summary: 'Choosing the right mix of gas pedal (stocks) and shock absorbers (bonds).',
              coreIdea:
                'Stocks grow wealth over decades but bounce sharply; high-quality bonds cushion crashes so you sleep calmly without panic-selling.',
              analogy: 'Pairing a fast engine with reliable suspension tuned for how bumpy a ride you can tolerate.',
              visualMentalModel: '80/20 Growth | 60/40 Balanced | 20/80 Near-Term Capital Preservation',
              handsOnExample:
                'If stocks grow from 70% to 80% of your mix, direct new contributions toward bonds until balanced.',
              firstPrinciplesNote:
                'Matching volatility to your true panic threshold avoids behavioral ruin during bear markets.',
              pitfalls: ['Picking 100% equities during a bull market only to panic-sell at the bottom of a -35% drop.'],
              checkQuestion: 'What role do high-quality government bonds play during an equity crash?',
            },
            intermediate: {
              summary: 'Threshold vs. calendar rebalancing and risk capacity vs. tolerance.',
              coreIdea:
                'Risk *capacity* depends on timeline and job stability; risk *tolerance* is emotional steadiness. Threshold rebalancing (e.g., ±5% bands) trims drift only when meaningful.',
              analogy: 'Stepping back toward center whenever leaning too far, instead of over-correcting daily.',
              visualMentalModel: 'Target 70/30 -> Band 65..75 -> Rebalance with new cashflows first (tax-free!).',
              handsOnExample:
                'Use tax-advantaged accounts for rebalancing sells so you avoid triggering capital gains taxes.',
              firstPrinciplesNote:
                'Low-correlation assets improve geometric portfolio Sharpe ratio when rebalanced systematically.',
              pitfalls: ['Rebalancing every single week in taxable accounts and creating unnecessary short-term taxes.'],
              checkQuestion: 'How can new monthly contributions help rebalance without selling anything?',
            },
            advanced: {
              summary: 'Glidepaths, correlation regimes, and liability-driven allocation.',
              coreIdea:
                'During inflation shocks, stock-bond correlations can flip positive temporarily—requiring shorter bond duration or TIPS to hedge real purchasing-power liabilities.',
              analogy: 'Checking whether your umbrella also leaks in sideways wind before relying on one defense.',
              visualMentalModel: 'Match Asset Duration to Goal Date -> Reduce Sequence Risk.',
              handsOnExample:
                'Segregate near-term goals (<3 years, e.g., house down payment) completely out of long-term equity glidepaths.',
              firstPrinciplesNote:
                'Separate buckets prevent short-term liquidity deadlines from colliding with long-duration market cycles.',
              pitfalls: ['Putting a 2-year home down payment into long-duration bonds or 100% equities.'],
              checkQuestion: 'Why shouldn’t money needed in 18 months sit in a 30-year Treasury fund or S&P 500 ETF?',
            },
          },
        },
      ],
    },
    {
      id: 'pf-tax-efficiency',
      title: 'Tax-Advantaged Accounts & Asset Location',
      cluster: 'Risk & Long-Term Strategy',
      layer: 2,
      summary: 'Keeping more compounding inside tax-sheltered wrappers and minimizing avoidable tax drag.',
      difficulty: 'intermediate',
      relatedKeywords: ['tax', 'roth', '401k', 'ira', 'capital gains', 'match'],
      subtopics: [
        {
          id: 'pf-tax-wrappers',
          title: 'Pre-Tax, Roth, Employer Match & Holding Periods',
          estimatedMinutes: 8,
          keyTakeaways: [
            'An employer match is an immediate 100% guaranteed return—capture it before extra taxable investing.',
            'Pre-tax defers taxes (best when current marginal rate > retirement rate); Roth locks in tax-free growth.',
          ],
          byLevel: {
            beginner: {
              summary: 'Using special tax-protected backpacks so compounding isn’t taxed every year.',
              coreIdea:
                'Tax-advantaged retirement/education accounts shield dividends and rebalancing from annual taxes, letting more money stay invested.',
              analogy: 'Growing crops inside a greenhouse protected from yearly frost.',
              visualMentalModel: 'Employer Match (Free 100%) -> Tax-Advantaged Accounts -> Taxable Brokerage.',
              handsOnExample:
                'Compare holding an index fund >1 year (lower long-term capital gains) vs trading under 1 year (ordinary income rate).',
              firstPrinciplesNote:
                'Because multiplication commutes, Pre-tax vs. Roth equals identical net wealth if tax rates stay unchanged—rate differences decide the winner.',
              pitfalls: ['Leaving employer match dollars unclaimed while investing inside a regular taxable brokerage.'],
              checkQuestion: 'Why is capturing a 100% employer match almost always step one after starter reserves?',
            },
            intermediate: {
              summary: 'Tax diversification and asset location principles.',
              coreIdea:
                'Holding tax-inefficient high-yield/bond income inside tax-deferred shelters and tax-efficient broad equity ETFs in taxable brokerage lowers lifetime tax drag.',
              analogy: 'Putting messy paint projects in the garage and clean framed art in the living room.',
              visualMentalModel: 'Tax-Deferred (Bonds/REITs) | Roth (High-Growth Equities) | Taxable (Broad ETFs)',
              handsOnExample:
                'Plan tax-bracket diversification (some Traditional + some Roth) for retirement withdrawal flexibility.',
              firstPrinciplesNote:
                'Tax-rate arbitrage compares marginal contribution rate against expected effective withdrawal bracket.',
              pitfalls: ['Triggering accidental wash sales when harvesting tax losses across IRA and taxable accounts.'],
              checkQuestion: 'Why do broad equity index ETFs work well in regular taxable brokerage accounts?',
            },
            advanced: {
              summary: 'Tax-loss harvesting, Roth conversion ladders, and withdrawal sequencing.',
              coreIdea:
                'Coordinating low-income gap years for Roth conversions and strategic capital gains harvesting lets retirees fill lower brackets smoothly.',
              analogy: 'Spreading water across wide low buckets rather than overflowing one tall bucket in a single spike year.',
              visualMentalModel: 'Fill Low Brackets Smoothly -> Avoid Bracket Cliffs & Surtaxes.',
              handsOnExample:
                'Simulate blending taxable, Traditional, and Roth withdrawals to stay under higher capital gains thresholds.',
              firstPrinciplesNote:
                'Multi-year lifetime tax minimization beats single-year myopic tax avoidance.',
              pitfalls: ['Chasing small tax-loss harvests with high-fee replacement funds.'],
              checkQuestion: 'When is a low-income gap year ideal for a partial Roth conversion?',
            },
          },
        },
      ],
    },
    {
      id: 'pf-behavioral-finance',
      title: 'Behavioral Biases & Calm Systems',
      cluster: 'Risk & Long-Term Strategy',
      layer: 3,
      summary: 'Overcoming loss aversion, recency bias, and FOMO with automated rules-based habits.',
      difficulty: 'intermediate',
      relatedKeywords: ['behavior', 'loss aversion', 'fomo', 'bias', 'automation', 'dca'],
      subtopics: [
        {
          id: 'pf-decision-systems',
          title: 'Loss Aversion, FOMO & Pre-Commitment Rules',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Losses hurt roughly twice as much psychologically as equivalent gains feel good (loss aversion).',
            'Automated dollar-cost averaging and written Investment Policy Statements protect you from emotional market swings.',
          ],
          byLevel: {
            beginner: {
              summary: 'Designing autopilot habits so headlines can’t trick you into buying high and selling low.',
              coreIdea:
                'Human brains evolved to run from danger, which pushes us to sell in market panics and chase hype at peaks. Automating monthly buys flips that script.',
              analogy: 'Putting groceries on an automatic list before going to the store hungry.',
              visualMentalModel: 'Automated Schedule + Long Horizon -> Immunity to Daily News Noise.',
              handsOnExample:
                'Write a 4-sentence personal plan stating *when* you change investments (life changes, not scary headlines).',
              firstPrinciplesNote:
                'Behavioral drag accounts for the gap between fund returns and actual investor returns.',
              pitfalls: ['Checking portfolio balance 10 times a day—frequent peeking magnifies perceived volatility!'],
              checkQuestion: 'Why does checking portfolio prices hourly increase panic selling?',
            },
            intermediate: {
              summary: 'Recency bias, sunk cost fallacy, and dollar-cost averaging.',
              coreIdea:
                'Recency bias projects recent bull or bear markets forever into the future. Sunk-cost thinking clings to losing picks hoping to "break even" instead of reallocating rationally.',
              analogy: 'Sitting through a bad movie just because you already bought the ticket.',
              visualMentalModel: 'Ask: "If I held cash today, would I still buy this exact asset?"',
              handsOnExample:
                'Apply the "cash test" to legacy concentrated employer stock grants or inherited holdings.',
              firstPrinciplesNote:
                'Only future expected risk-return and current tax/transaction costs matter—not past purchase price.',
              pitfalls: ['Anchoring decisions on an arbitrary past purchase price rather than current value and concentration risk.'],
              checkQuestion: 'How does the "cash test" expose sunk-cost attachment to a stock?',
            },
            advanced: {
              summary: 'Myopic loss aversion and written Investment Policy Statements.',
              coreIdea:
                'An explicit IPS pre-commits rebalancing triggers, concentration caps (e.g., single stock <= 10%), and waiting periods before tactical changes.',
              analogy: 'Ulysses tying himself to the mast before hearing the Sirens sing.',
              visualMentalModel: 'Written IPS -> 72-Hour Cooling Rule -> Disciplined Execution.',
              handsOnExample:
                'Draft rebalancing thresholds and max single-position caps in plain language.',
              firstPrinciplesNote:
                'Pre-commitment narrows emotional degrees of freedom during tail market events.',
              pitfalls: ['Drafting vague rules ("sell if risky") that bend to rationalizations in real time.'],
              checkQuestion: 'Why does an Investment Policy Statement need concrete numeric rules?',
            },
          },
        },
      ],
    },
  ],
  edges: [
    { id: 'e-pf-1', from: 'pf-cashflow', to: 'pf-emergency-buffer', relation: 'requires', label: 'Positive cashflow funds safety buffers' },
    { id: 'e-pf-2', from: 'pf-cashflow', to: 'pf-compounding', relation: 'enables', label: 'Consistent savings fuel compounding' },
    { id: 'e-pf-3', from: 'pf-emergency-buffer', to: 'pf-asset-allocation', relation: 'requires', label: 'Liquidity prevents panic selling' },
    { id: 'e-pf-4', from: 'pf-compounding', to: 'pf-inflation', relation: 'contrasts_with', label: 'Returns must outpace inflation' },
    { id: 'e-pf-5', from: 'pf-compounding', to: 'pf-index-funds', relation: 'enables', label: 'Low fees keep compounding intact' },
    { id: 'e-pf-6', from: 'pf-index-funds', to: 'pf-asset-allocation', relation: 'enables', label: 'Broad funds fill asset buckets' },
    { id: 'e-pf-7', from: 'pf-asset-allocation', to: 'pf-tax-efficiency', relation: 'related', label: 'Asset location boosts net returns' },
    { id: 'e-pf-8', from: 'pf-asset-allocation', to: 'pf-behavioral-finance', relation: 'requires', label: 'Right risk mix supports calm habits' },
  ],
  practiceItems: [
    {
      id: 'pf-q-rule72',
      format: 'mcq',
      conceptId: 'pf-compounding',
      difficulty: 'beginner',
      isChallenge: false,
      prompt:
        'Using the Rule of 72, roughly how long does an investment take to double at an average 9% annual compound return?',
      options: [
        { id: 'a', label: 'About 8 years', distractorFeedback: '' },
        { id: 'b', label: 'About 12 years', distractorFeedback: '72 / 9 = 8 years! 12 years corresponds to a 6% return.' },
        { id: 'c', label: 'About 18 years', distractorFeedback: 'Divide 72 by the annual percentage rate (9), giving 8 years.' },
      ],
      correctOptionId: 'a',
      explanation: '72 / 9 = 8 years—simple mental arithmetic for exponential doubling.',
    },
    {
      id: 'pf-q-emergency',
      format: 'mcq',
      conceptId: 'pf-emergency-buffer',
      difficulty: 'beginner',
      isChallenge: false,
      prompt:
        'Where does a 3–6 month emergency fund belong, and why?',
      options: [
        {
          id: 'a',
          label: 'In a liquid, principal-safe account (HYSA or money market) so it stays intact during job or market downturns',
          distractorFeedback: '',
        },
        {
          id: 'b',
          label: '100% in high-growth single stocks to maximize upside',
          distractorFeedback: 'Stocks can drop 30–50% right when recessions cause layoffs, forcing sales at the bottom.',
        },
        {
          id: 'c',
          label: 'Locked inside an illiquid 10-year certificate or retirement penalty account',
          distractorFeedback: 'Emergency reserves must be reachable immediately without early withdrawal penalties.',
        },
      ],
      correctOptionId: 'a',
      explanation:
        'Emergency reserves prioritize availability and principal stability over maximizing return.',
    },
    {
      id: 'pf-text-inflation',
      format: 'text',
      conceptId: 'pf-inflation',
      difficulty: 'beginner',
      isChallenge: false,
      prompt:
        'Explain the difference between nominal return and real return, using an account paying 3% interest during 4% inflation as an example.',
      guidance:
        'Describe how purchasing power changes even when the dollar balance ticks upward.',
      expectedKeyConcepts: ['nominal', 'real', 'purchasing power', 'inflation', 'negative', 'lose'],
      sampleStrongAnswer:
        'Nominal return is the headline 3% dollar growth, while real return adjusts for inflation (~3% - 4% = -1%). Even though your account has more dollars, rising prices shrink your real purchasing power by roughly 1% per year.',
      explanation:
        'Tracking real after-inflation returns prevents mistaking stagnant cash for wealth preservation.',
    },
    {
      id: 'pf-voice-diversification',
      format: 'voice',
      conceptId: 'pf-index-funds',
      difficulty: 'intermediate',
      isChallenge: false,
      prompt:
        'Explain verbally why low-cost broad index funds protect beginners better than picking 2–3 favorite brand stocks.',
      guidance:
        'Cover single-company risk, fees, and owning thousands of companies automatically.',
      expectedKeyConcepts: ['risk', 'diversif', 'fee', 'company', 'index', 'market'],
      sampleStrongAnswer:
        'Any single beloved company can lose market share or stumble, wiping out concentrated savings. Broad index funds spread your money across hundreds or thousands of businesses for very low fees, eliminating single-company blowup risk while capturing overall economic growth.',
      explanation:
        'Broad diversification removes uncompensated single-firm risk at minimal fee drag.',
    },
    {
      id: 'pf-puzzle-seq-waterfall',
      format: 'puzzle',
      puzzleKind: 'sequence',
      conceptId: 'pf-cashflow',
      difficulty: 'beginner',
      isChallenge: false,
      title: 'Personal Finance Priority Waterfall',
      prompt: 'Order these foundational money steps from first priority to long-term optimizer.',
      items: [
        { id: 'w1', text: 'Build starter 1-month buffer and capture full employer retirement match' },
        { id: 'w2', text: 'Eliminate high-interest revolving debt (e.g. >8–10% APR)' },
        { id: 'w3', text: 'Grow liquid emergency buffer to 3–6 months of essentials' },
        { id: 'w4', text: 'Automate low-cost diversified investing matched to risk tolerance' },
      ],
      correctOrder: ['w1', 'w2', 'w3', 'w4'],
      explanation:
        'Securing free employer matches, extinguishing high-rate debt, and ensuring liquidity creates a rock-solid foundation for investing.',
    },
    {
      id: 'pf-puzzle-match-biases',
      format: 'puzzle',
      puzzleKind: 'match',
      conceptId: 'pf-behavioral-finance',
      difficulty: 'intermediate',
      isChallenge: false,
      title: 'Match the Bias or Concept to Its Antidote',
      prompt: 'Connect each financial pitfall or tool to the smartest behavioral response.',
      pairs: [
        { id: 'b1', left: 'Panic during market drops', right: 'Automated monthly investing + written plan' },
        { id: 'b2', left: 'Sunk-cost attachment', right: 'Ask: Would I buy this today if I held cash?' },
        { id: 'b3', left: 'Portfolio drift after rally', right: 'Rules-based rebalancing back toward targets' },
        { id: 'b4', left: 'Annual fee erosion', right: 'Low-expense-ratio broad index funds' },
      ],
      explanation:
        'Simple rules outperform willpower when emotions run high.',
    },
    buildCrosswordPuzzle({
      id: 'pf-crossword-core',
      conceptId: 'pf-asset-allocation',
      difficulty: 'beginner',
      title: 'Smart Investing Crossword',
      prompt: 'Connect core finance concepts from inflation and compounding to tax wrappers.',
      explanation: 'Clear fundamentals keep long-term investing simple and sustainable.',
      words: [
        {
          answer: 'COMPOUND',
          clue: 'Growth earning returns on previous returns over time',
          conceptId: 'pf-compounding',
          explanation: 'Turns consistent modest contributions into major long-term wealth.',
        },
        {
          answer: 'ROTH',
          clue: 'Tax-advantaged account style funded after tax for tax-free growth',
          conceptId: 'pf-tax-efficiency',
          explanation: 'Ideal when future tax rates may equal or exceed today’s bracket.',
        },
        {
          answer: 'INDEX',
          clue: 'Market-tracking fund holding hundreds or thousands of companies',
          conceptId: 'pf-index-funds',
          explanation: 'Delivers instant diversification at tiny annual cost.',
        },
        {
          answer: 'REAL',
          clue: 'Type of return measured AFTER subtracting inflation',
          conceptId: 'pf-inflation',
          explanation: 'Reflects true purchasing power gains.',
        },
        {
          answer: 'LIQUID',
          clue: 'Describes safe cash reserves accessible quickly without penalty',
          conceptId: 'pf-emergency-buffer',
          explanation: 'Essential property of an emergency fund.',
        },
        {
          answer: 'BONDS',
          clue: 'Fixed-income shock absorbers balancing equity volatility',
          conceptId: 'pf-asset-allocation',
          explanation: 'Smooth drawdowns so investors stay invested through storms.',
        },
      ],
    }),
    {
      id: 'pf-challenge-cagr',
      format: 'text',
      conceptId: 'pf-compounding',
      difficulty: 'advanced',
      isChallenge: true,
      prompt:
        'Optional Mastery Challenge: Portfolio A returns +50% in Year 1 and -50% in Year 2. Portfolio B returns 0% both years. Which ends higher, and why does lower volatility matter for compound wealth?',
      guidance:
        'Show the exact ending multiplier (`1.5 * 0.5 = 0.75`) and connect variance drag to geometric returns.',
      expectedKeyConcepts: ['75', 'lower', 'loss', '100', 'variance', 'geometric', 'volatility'],
      sampleStrongAnswer:
        'Portfolio A ends at 0.75x (down 25%) while Portfolio B stays at 1.00x, even though both have a 0% arithmetic average! Because losses shrink the base that future gains multiply on (a 50% drop needs +100% to recover), higher volatility drags down geometric compound returns.',
      explanation:
        'Geometric compounding penalizes deep drawdowns asymmetrically—managing downside volatility protects long-run growth.',
    },
  ],
};
