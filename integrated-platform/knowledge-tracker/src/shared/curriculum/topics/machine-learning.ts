import type { TopicGraph } from '../../types';
import { buildCrosswordPuzzle } from '../crossword-builder';

export const machineLearningTopic: TopicGraph = {
  id: 'machine-learning-foundations',
  title: 'Machine Learning Foundations',
  subtitle: 'From raw data & gradient descent to generalization, ensembles, and neural attention',
  category: 'AI & Data Science',
  estimatedHours: 6,
  nodes: [
    {
      id: 'ml-data-features',
      title: 'Data & Feature Representations',
      cluster: 'Core Intuition',
      layer: 0,
      summary: 'How raw observations become structured numeric vectors that models can reason over.',
      difficulty: 'beginner',
      relatedKeywords: ['features', 'labels', 'encoding', 'scaling', 'normalization', 'split'],
      subtopics: [
        {
          id: 'ml-features-signals',
          title: 'Signals, Features & Target Labels',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Features are measurable inputs (X); targets are what we want to predict (y).',
            'Informative features separate patterns cleanly; leaky features cheat using future information.',
            'Train/validation/test splits prevent evaluating memorization as real learning.',
          ],
          byLevel: {
            beginner: {
              summary: 'Turning everyday clues into numbers a model can learn patterns from.',
              coreIdea:
                'Imagine guessing house prices. Bedrooms, square footage, and neighborhood are features (clues), while the sale price is the label (answer).',
              analogy:
                'Think of features like ingredients on a nutrition label—a recipe model reads the numbers rather than tasting the dish.',
              visualMentalModel:
                'Raw Event -> [Feature Extractor] -> Numeric Vector [x1, x2, x3] -> Model -> Prediction y-hat.',
              handsOnExample:
                'Convert a listing `{ rooms: 3, city: "Austin" }` into `[3, 1, 0]` using one-hot encoding for city.',
              firstPrinciplesNote:
                'Every supervised learner approximates a mapping f(X) ≈ y over a sample distribution.',
              pitfalls: [
                'Including future-only data (data leakage) like using post-purchase refund flags to predict checkout.',
                'Feeding arbitrary integer IDs (e.g., zip codes as 10001 vs 90210) as linear magnitudes.',
              ],
              checkQuestion: 'Why must we hold out a test set before tuning features?',
            },
            intermediate: {
              summary: 'Feature engineering, encoding, scaling, and leakage prevention.',
              coreIdea:
                'Model quality is bounded by feature representation. Continuous features often require scaling for distance- or gradient-based learners, while categorical variables need one-hot or target encoding computed strictly on training folds.',
              analogy:
                'Comparing meters and kilometers without unit conversion causes distance metrics to overweight whichever column happens to have larger raw numbers.',
              visualMentalModel:
                'Fit Scaler/Encoder on Train Fold ONLY -> Transform Train, Val, and Test -> Zero Leakage.',
              handsOnExample:
                'Standardize income `(x - mean) / std` using training statistics before fitting regularized logistic regression.',
              firstPrinciplesNote:
                'Conditioning transforms solely on D_train preserves statistical independence of D_test.',
              pitfalls: [
                'Computing global mean/variance across the entire dataset prior to train/test splitting.',
                'High-cardinality one-hot explosion without regularization or hashing.',
              ],
              checkQuestion: 'What breaks if you fit a StandardScaler before splitting train and test?',
            },
            advanced: {
              summary: 'Manifold structure, distribution shift, and invariant representations.',
              coreIdea:
                'Effective representations align feature geometry with task invariance—minimizing mutual information with spurious confounders while preserving causal signal across covariate shift.',
              analogy:
                'A good coordinate transform straightens a tangled spiral so a simple hyperplane can slice between classes.',
              visualMentalModel:
                'P_train(X,Y) vs P_prod(X,Y): Covariate shift alters P(X) while concept drift alters P(Y|X).',
              handsOnExample:
                'Detect covariate shift via adversarial validation (train a classifier to distinguish train vs. prod features).',
              firstPrinciplesNote:
                'By the Data Processing Inequality, transformations cannot create information absent in X, only expose it to constrained hypothesis classes.',
              pitfalls: [
                'Relying on proxy correlations that collapse under deployment shift.',
                'Ignoring temporal ordering in time-series splits.',
              ],
              checkQuestion: 'How does covariate shift differ from concept drift?',
            },
          },
        },
        {
          id: 'ml-train-val-test',
          title: 'Splitting Data & Avoiding Leakage',
          estimatedMinutes: 7,
          keyTakeaways: [
            'Training data teaches weights; validation guides design choices; test verifies final generalization.',
            'Grouped or time-ordered data requires group or temporal splits, not random shuffles.',
          ],
          byLevel: {
            beginner: {
              summary: 'Why we keep a sealed exam folder separate from practice flashcards.',
              coreIdea:
                'If you study the exact exam answers beforehand, a high score proves memorization, not understanding. A validation set acts like a mock quiz, and the test set is the unseen final.',
              analogy: 'Flashcards (train), practice test (validation), real exam (test).',
              visualMentalModel: '[ 70% Train ] | [ 15% Validation ] | [ 15% Sealed Test ]',
              handsOnExample:
                'Split customer churn data by signup date so past months predict future months.',
              firstPrinciplesNote:
                'Empirical risk on seen samples underestimates true expected risk on unseen data.',
              pitfalls: ['Repeatedly tweaking features against the test set until it leaks into decisions.'],
              checkQuestion: 'What is the difference between a validation set and a test set?',
            },
            intermediate: {
              summary: 'Cross-validation, stratified folds, and group leakage.',
              coreIdea:
                'k-Fold cross-validation reduces variance in validation estimates on smaller datasets, while GroupKFold prevents the same user or patient from appearing in both train and validation folds.',
              analogy:
                'Evaluating a medical model on different X-rays of the same patient tests patient recognition, not disease diagnosis.',
              visualMentalModel: '5 Folds -> Rotate 4 Train / 1 Val -> Average Metric ± Std Error.',
              handsOnExample:
                'Use stratified k-fold when positive fraud cases are only 1.5% of rows.',
              firstPrinciplesNote:
                'Splitting must respect the unit of deployment generalization (user, session, timestamp).',
              pitfalls: ['Randomly splitting time-series events and leaking tomorrow into yesterday.'],
              checkQuestion: 'When is random k-fold invalid even if class balance looks fine?',
            },
            advanced: {
              summary: 'Nested cross-validation and adaptive overfitting.',
              coreIdea:
                'Repeated hyperparameter search against a fixed validation set introduces selection bias (~O(sqrt(log M / n))). Nested CV isolates model selection from unbiased outer risk estimation.',
              analogy:
                'Running 1,000 backtests on historical stocks eventually finds a lucky rule purely by noise.',
              visualMentalModel: 'Outer Loop (Risk Estimate) -> Inner Loop (Hyperparameter Search).',
              handsOnExample:
                'Track validation reuse count and reserve a fresh holdout slice for final release sign-off.',
              firstPrinciplesNote:
                'Multiple hypothesis testing inflates optimism proportional to effective search capacity.',
              pitfalls: ['Comparing 50 architectures on one validation split and reporting best score as unbiased.'],
              checkQuestion: 'Why does heavy hyperparameter tuning degrade validation set reliability?',
            },
          },
        },
      ],
    },
    {
      id: 'ml-linear-models',
      title: 'Linear Models & Decision Boundaries',
      cluster: 'Core Intuition',
      layer: 1,
      summary: 'Weighted sums, geometric hyperplanes, and turning scores into calibrated probabilities.',
      difficulty: 'beginner',
      relatedKeywords: ['weights', 'bias', 'regression', 'logistic', 'sigmoid', 'hyperplane'],
      subtopics: [
        {
          id: 'ml-weighted-sum',
          title: 'Weights, Bias & Hyperplanes',
          estimatedMinutes: 9,
          keyTakeaways: [
            'A linear model computes y_hat = w · x + b.',
            'Weights measure each feature’s directional influence; bias shifts the baseline.',
            'Logistic regression passes that linear score through a sigmoid to output probabilities in (0, 1).',
          ],
          byLevel: {
            beginner: {
              summary: 'Adding weighted clues together to score an outcome.',
              coreIdea:
                'Each feature gets an importance dial (weight). Positive weights push the prediction up; negative weights pull it down; bias sets the starting score when all features are zero.',
              analogy:
                'A movie critic scoring a film by adding +3 for great pacing, +2 for acting, and -4 for confusing plot.',
              visualMentalModel: 'score = (w1 * x1) + (w2 * x2) + b -> Sigmoid -> Probability 0..100%.',
              handsOnExample: 'If spam score = 2*(has_link) + 3*(free_money) - 2, score > 0 predicts spam.',
              firstPrinciplesNote:
                'Setting w·x + b = 0 defines a flat boundary dividing feature space into two half-spaces.',
              pitfalls: ['Expecting a single straight boundary to separate XOR or concentric ring patterns.'],
              checkQuestion: 'What geometric role does the bias term b play?',
            },
            intermediate: {
              summary: 'Linear vs. logistic regression and log-odds interpretation.',
              coreIdea:
                'Logistic regression models log-odds linearly (`log(p/(1-p)) = w·x + b`), ensuring predictions stay bounded in (0,1) while keeping the decision boundary linear in X.',
              analogy:
                'Weights push along an unbounded log-odds thermometer, while the sigmoid squashes that reading into a 0–100% chance.',
              visualMentalModel: 'z = w·x + b  ==>  p = 1 / (1 + e^-z).',
              handsOnExample:
                'Interpret weight w_j = 0.69 as roughly doubling the odds (`e^0.69 ≈ 2`) per unit increase in x_j.',
              firstPrinciplesNote:
                'Logistic regression corresponds to maximum likelihood estimation under a Bernoulli observation model.',
              pitfalls: ['Assuming linear weights stay valid if input features are collinear.'],
              checkQuestion: 'Why do we apply sigmoid rather than fitting linear regression directly to 0/1 labels?',
            },
            advanced: {
              summary: 'Generalized linear models, canonical links, and basis expansions.',
              coreIdea:
                'Both linear and logistic regression belong to GLMs via exponential-family canonical links. Non-linear boundaries emerge cleanly via kernel methods or basis projections φ(x) while keeping optimization convex.',
              analogy:
                'Lifting a 2D circle onto a 3D paraboloid lets a flat sheet of glass slice the middle cleanly.',
              visualMentalModel: 'x -> Basis/Kernel φ(x) -> Convex Optimization in lifted space.',
              handsOnExample:
                'Add polynomial interaction features x1*x2 to let logistic regression capture XOR curvature.',
              firstPrinciplesNote:
                'Convexity guarantees every local minimum of negative log-likelihood (with L2 penalty) is the unique global minimum.',
              pitfalls: ['Unregularized logistic regression weights diverge to infinity on linearly separable data.'],
              checkQuestion: 'Why do weights diverge on perfectly separable data without regularization?',
            },
          },
        },
      ],
    },
    {
      id: 'ml-loss-gradient-descent',
      title: 'Loss Functions & Gradient Descent',
      cluster: 'Optimization & Generalization',
      layer: 1,
      summary: 'Measuring prediction error as a smooth landscape and walking downhill toward better weights.',
      difficulty: 'beginner',
      relatedKeywords: ['loss', 'mse', 'cross-entropy', 'gradient', 'learning rate', 'sgd'],
      subtopics: [
        {
          id: 'ml-loss-surfaces',
          title: 'Measuring Mistakes with Loss Functions',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Loss functions translate mistakes into a single differentiable number to minimize.',
            'MSE fits continuous targets; cross-entropy heavily penalizes confident wrong probabilities.',
          ],
          byLevel: {
            beginner: {
              summary: 'Giving the model a clear error score so it knows how wrong it was.',
              coreIdea:
                'Instead of just saying "wrong," a loss function measures *how far off* the prediction was so small improvements show up immediately.',
              analogy:
                'Playing "hot or cold" with an exact distance readout rather than only "yes/no".',
              visualMentalModel: 'Prediction vs Truth -> Loss Function -> Single Error Score (lower is better).',
              handsOnExample:
                'Predicting 10% rain when it pours incurs a much larger cross-entropy penalty than predicting 45%.',
              firstPrinciplesNote:
                'Smooth loss surfaces allow calculus to reveal which direction shrinks error.',
              pitfalls: ['Confusing evaluation metrics (like accuracy, which has flat steps) with differentiable training loss.'],
              checkQuestion: 'Why can’t gradient descent directly optimize raw step-function accuracy?',
            },
            intermediate: {
              summary: 'MSE, MAE, and binary cross-entropy trade-offs.',
              coreIdea:
                'MSE squares residuals (sensitive to outliers, smooth gradient near zero), MAE uses absolute residuals (robust to outliers), and Cross-Entropy aligns predicted probabilities with maximum likelihood.',
              analogy:
                'Squaring errors makes one 10-unit mistake hurt as much as a hundred 1-unit mistakes.',
              visualMentalModel: 'MSE = mean((y - y_hat)^2)  |  BCE = -[y log(p) + (1-y) log(1-p)].',
              handsOnExample:
                'Switch house-price training from MSE to Huber loss when luxury mansions create extreme outliers.',
              firstPrinciplesNote:
                'Minimizing expected MSE yields the conditional mean E[Y|X], whereas MAE yields the conditional median.',
              pitfalls: ['Using MSE with sigmoid activations causes vanishing gradients when predictions saturate near 0 or 1.'],
              checkQuestion: 'When does Huber or MAE loss outperform MSE?',
            },
            advanced: {
              summary: 'Bregman divergences, proper scoring rules, and curvature conditioning.',
              coreIdea:
                'Proper scoring rules like log-loss uniquely incentivize calibrated probability predictions. Loss Hessian conditioning dictates gradient descent convergence speed.',
              analogy:
                'An ill-conditioned valley forces steepest descent to bounce across steep walls while creeping slowly along the floor.',
              visualMentalModel: 'Condition number κ = λ_max / λ_min controls zigzag vs direct descent.',
              handsOnExample:
                'Normalize inputs and add Adam/momentum to precondition anisotropic curvature.',
              firstPrinciplesNote:
                'Cross-entropy equals KL divergence plus constant data entropy H(Y|X).',
              pitfalls: ['Extreme class imbalance drowning minority gradients without focal or weighted loss.'],
              checkQuestion: 'How does input feature scaling affect the Hessian condition number?',
            },
          },
        },
        {
          id: 'ml-gradient-steps',
          title: 'Gradient Descent & Learning Rate',
          estimatedMinutes: 9,
          keyTakeaways: [
            'The gradient points uphill; we step in the opposite direction.',
            'Too small a learning rate stalls; too large overshoots and diverges.',
            'Mini-batches balance noisy speed with stable hardware vectorization.',
          ],
          byLevel: {
            beginner: {
              summary: 'Taking measured steps downhill in thick fog to find the valley floor.',
              coreIdea:
                'Imagine standing blindfolded on a hill and feeling the slope under your boots. You take a small step downhill—that step size is your learning rate.',
              analogy:
                'Adjusting shower temperature: huge twists swing from freezing to scalding; tiny nudges converge smoothly.',
              visualMentalModel: 'w_new = w_old - (learning_rate * slope)',
              handsOnExample:
                'If loss spikes upward every epoch, cut the learning rate by 10x and re-run.',
              firstPrinciplesNote:
                'First-order Taylor approximation guarantees small steps opposite the gradient reduce loss locally.',
              pitfalls: ['Setting a giant learning rate that bounces higher up the canyon walls.'],
              checkQuestion: 'What happens visually to training loss when the learning rate is too high?',
            },
            intermediate: {
              summary: 'Batch vs. mini-batch SGD, momentum, and learning-rate schedules.',
              coreIdea:
                'Mini-batch SGD estimates gradients on 32–256 samples per step, injecting helpful noise that escapes shallow plateaus while keeping GPU/CPU throughput high. Momentum smooths noisy oscillations.',
              analogy:
                'A heavy rolling bowling ball builds momentum downhill and glides past tiny bumps rather than reversing at every pebble.',
              visualMentalModel: 'v = β*v + grad  -->  w = w - lr*v',
              handsOnExample:
                'Use warmup + cosine decay so initial random weights stabilize before annealing into a wide minimum.',
              firstPrinciplesNote:
                'Stochastic gradient noise scales inversely with batch size and proportionally with learning rate.',
              pitfalls: ['Increasing batch size without scaling learning rate or warmup steps.'],
              checkQuestion: 'Why does mini-batch SGD often generalize slightly better than full-batch GD?',
            },
            advanced: {
              summary: 'Adaptive optimizers (AdamW), decoupled weight decay, and flat minima.',
              coreIdea:
                'Adam tracks per-parameter first and second moments, effectively normalizing gradient scales, while AdamW decouples weight decay from adaptive denominator scaling.',
              analogy:
                'Per-axis suspension adjusts stride length independently along flat highways and steep mountain paths.',
              visualMentalModel: 'm_t (momentum), v_t (RMS curvature) -> decoupled decay w -= lr*λ*w.',
              handsOnExample:
                'Prefer AdamW over standard L2-in-Adam when training transformers or deep embeddings.',
              firstPrinciplesNote:
                'Coupling L2 penalty inside adaptive variance divides decay differently across frequent vs. sparse parameters.',
              pitfalls: ['Assuming Adam removes all sensitivity to learning-rate schedule and gradient clipping.'],
              checkQuestion: 'Why did AdamW need to decouple weight decay from standard Adam?',
            },
          },
        },
      ],
    },
    {
      id: 'ml-overfitting-regularization',
      title: 'Bias, Variance & Regularization',
      cluster: 'Optimization & Generalization',
      layer: 2,
      summary: 'Balancing model flexibility so it captures real laws without memorizing noise.',
      difficulty: 'intermediate',
      relatedKeywords: ['overfitting', 'underfitting', 'bias', 'variance', 'l2', 'dropout', 'regularization'],
      subtopics: [
        {
          id: 'ml-bias-variance',
          title: 'The Bias-Variance Trade-off',
          estimatedMinutes: 9,
          keyTakeaways: [
            'High bias (underfitting) misses underlying structure; high variance (overfitting) memorizes sample noise.',
            'Diagnosis compares training error against validation error.',
          ],
          byLevel: {
            beginner: {
              summary: 'Too simple misses the pattern; too complex memorizes quirks.',
              coreIdea:
                'Drawing a straight line through a curved rollercoaster underfits (high bias). Drawing a wild squiggle passing through every single data dot overfits (high variance).',
              analogy:
                'Memorizing exact test typos vs. understanding the subject too vaguely.',
              visualMentalModel:
                'Train Error high + Val Error high => Underfitting | Train Error ~0 + Val Error high => Overfitting.',
              handsOnExample:
                'Compare a degree-1 line, degree-3 curve, and degree-15 polynomial on 20 noisy points.',
              firstPrinciplesNote:
                'Expected MSE decomposes into Bias^2 + Variance + Irreducible Noise.',
              pitfalls: ['Adding more model layers when the actual issue is missing informative features or noisy labels.'],
              checkQuestion: 'If training accuracy is 99% and validation accuracy is 61%, what is happening?',
            },
            intermediate: {
              summary: 'Learning curves and targeted interventions.',
              coreIdea:
                'Plotting error against dataset size separates bias from variance: if train and val curves converge high, add capacity or features; if a wide gap remains, gather data or regularize.',
              analogy:
                'If extra practice essays don’t improve your score, you need clearer rules; if practice is great and exams flop, you memorized.',
              visualMentalModel: 'Wide Train-Val Gap -> Reduce Capacity / Add Data / Regularize.',
              handsOnExample:
                'Inspect learning curves across 10%, 30%, 60%, 100% of data before choosing between bigger model vs. dropout.',
              firstPrinciplesNote:
                'Variance shrinks as O(1/n) with independent training samples for fixed hypothesis capacity.',
              pitfalls: ['Tuning complexity without looking at training error first.'],
              checkQuestion: 'When does collecting 10x more training data NOT help much?',
            },
            advanced: {
              summary: 'Double descent and implicit regularization in overparameterized regimes.',
              coreIdea:
                'Classical U-shaped risk gives way to double descent near the interpolation threshold, where minimum-norm inductive bias smoothly regularizes hugely overparameterized models.',
              analogy:
                'Among infinitely many curves passing through points, gradient descent naturally prefers the smoothest minimum-norm bridge.',
              visualMentalModel: 'Underparameterized U-curve -> Interpolation Spike -> Smooth Overparameterized Regime.',
              handsOnExample:
                'Observe validation loss dipping again past parameter-to-sample ratio > 1 under early stopping.',
              firstPrinciplesNote:
                'SGD trajectory and initialization induce spectral bias favoring low-frequency functions first.',
              pitfalls: ['Assuming large parameter count automatically causes catastrophic overfitting without testing inductive bias.'],
              checkQuestion: 'What happens near the interpolation threshold in double descent?',
            },
          },
        },
        {
          id: 'ml-regularization-tools',
          title: 'L1/L2 Penalties, Early Stopping & Dropout',
          estimatedMinutes: 8,
          keyTakeaways: [
            'L2 (Ridge) shrinks large weights smoothly; L1 (Lasso) drives weak weights to exact zero.',
            'Early stopping halts training when validation loss begins climbing.',
          ],
          byLevel: {
            beginner: {
              summary: 'Gentle guardrails that keep models from obsessing over tiny details.',
              coreIdea:
                'Regularization adds a small penalty for overly extreme weights, nudging the model toward simpler explanations that generalize better.',
              analogy:
                'Packing a carry-on bag with a weight fee encourages keeping only genuinely useful items.',
              visualMentalModel: 'Total Objective = Data Loss + λ * Weight Size Penalty.',
              handsOnExample:
                'Enable L2 penalty λ = 0.01 when coefficients swing wildly between samples.',
              firstPrinciplesNote:
                'Penalizing norm constrains the effective volume of hypothesis space.',
              pitfalls: ['Setting λ so huge that the model collapses to predicting the constant average.'],
              checkQuestion: 'Why does L1 regularization naturally perform feature selection?',
            },
            intermediate: {
              summary: 'L1 sparsity vs L2 shrinkage, plus dropout and data augmentation.',
              coreIdea:
                'Diamond-shaped L1 constraint corners produce exact zeros (sparse features), while spherical L2 shares weight across correlated predictors. Dropout forces redundant sub-networks during training.',
              analogy:
                'Dropout is like randomly resting starters in practice so the whole team learns to collaborate rather than relying on one superstar.',
              visualMentalModel: 'L1 = sum(|w|) -> Sparse  |  L2 = sum(w^2) -> Smooth small weights.',
              handsOnExample:
                'Remember to disable dropout (`model.eval()`) at inference time so predictions stay deterministic.',
              firstPrinciplesNote:
                'Gaussian prior on weights yields L2 MAP estimation; Laplace prior yields L1.',
              pitfalls: ['Forgetting to standardize features before applying uniform L1/L2 penalties.'],
              checkQuestion: 'Why must features be scaled before applying L2 regularization?',
            },
            advanced: {
              summary: 'Implicit regularization of early stopping and weight decay.',
              coreIdea:
                'Stopping gradient descent early restricts excursion radius along low-curvature eigen-directions, acting similarly to Tikhonov (L2) regularization without explicit penalty tuning.',
              analogy:
                'Walking only 100 steps from the origin prevents reaching distant noisy corners.',
              visualMentalModel: 't_stop * lr  ≈  1 / λ_effective.',
              handsOnExample:
                'Combine early stopping patience with augmentation consistency on limited labeled data.',
              firstPrinciplesNote:
                'Along eigenmode i with eigenvalue σ_i^2, GD attenuates components by (1 - η σ_i^2)^t.',
              pitfalls: ['Stopping too early during temporary noisy plateaus without patience windows.'],
              checkQuestion: 'How does early stopping relate mathematically to L2 shrinkage?',
            },
          },
        },
      ],
    },
    {
      id: 'ml-validation-metrics',
      title: 'Evaluation Metrics & Calibration',
      cluster: 'Optimization & Generalization',
      layer: 2,
      summary: 'Choosing metrics that match real-world error costs—precision, recall, AUC, and calibration.',
      difficulty: 'intermediate',
      relatedKeywords: ['precision', 'recall', 'f1', 'roc', 'auc', 'calibration', 'imbalance'],
      subtopics: [
        {
          id: 'ml-precision-recall',
          title: 'Precision, Recall & Threshold Trade-offs',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Accuracy misleads on imbalanced datasets.',
            'Precision asks: of flagged positives, how many are real? Recall asks: of real positives, how many did we catch?',
          ],
          byLevel: {
            beginner: {
              summary: 'Why 99% accuracy can still mean a completely broken detector.',
              coreIdea:
                'If 99% of emails are safe, a lazy filter saying "safe" every time hits 99% accuracy while catching 0% of spam. Precision and recall catch that trap.',
              analogy:
                'A smoke alarm with high recall never misses a fire; one with high precision doesn’t screech when you make toast.',
              visualMentalModel: 'Precision = TP / (TP + FP)  |  Recall = TP / (TP + FN).',
              handsOnExample:
                'Lower the probability threshold from 0.5 to 0.25 for medical screening where missed cases cost far more than re-tests.',
              firstPrinciplesNote:
                'Decision thresholds map continuous probability estimates onto asymmetric cost matrices.',
              pitfalls: ['Reporting accuracy alone on rare-event fraud or disease data.'],
              checkQuestion: 'When would you prioritize recall over precision?',
            },
            intermediate: {
              summary: 'ROC-AUC vs. PR-AUC and probability calibration.',
              coreIdea:
                'ROC-AUC measures ranking quality independent of class prior, whereas Precision-Recall AUC reflects positive-class purity under severe imbalance. Calibration checks whether "70% confident" truly wins 70% of the time.',
              analogy:
                'Ranking candidates accurately (AUC) differs from giving realistic weather percentages (calibration).',
              visualMentalModel: 'PR-AUC reveals false-positive blowup under 1:100 skew.',
              handsOnExample:
                'Plot reliability diagrams and apply Platt scaling or isotonic regression if predicted probabilities cluster near extremes.',
              firstPrinciplesNote:
                'Expected Calibration Error (ECE) compares empirical conditional accuracy against mean predicted probability per bin.',
              pitfalls: ['Assuming high ROC-AUC guarantees well-calibrated probabilities.'],
              checkQuestion: 'Why does PR-AUC reveal problems that ROC-AUC can mask under extreme imbalance?',
            },
            advanced: {
              summary: 'Bayes-optimal thresholds under asymmetric utility.',
              coreIdea:
                'Given calibrated P(Y=1|X) and false-positive/false-negative costs C_FP, C_FN, the Bayes-optimal threshold is C_FP / (C_FP + C_FN)—not 0.5.',
              analogy:
                'Decision theory separates *estimating reality* (calibration) from *choosing an action* (cost-aware threshold).',
              visualMentalModel: 'p* = C_FP / (C_FP + C_FN)',
              handsOnExample:
                'Decouple model calibration from policy thresholds so business cost changes require zero retraining.',
              firstPrinciplesNote:
                'Proper scoring rules optimize probability honesty prior to downstream threshold selection.',
              pitfalls: ['Resampling training data (SMOTE/undersampling) without re-calibrating predicted base-rate probabilities.'],
              checkQuestion: 'What happens to predicted probabilities after oversampling the minority class?',
            },
          },
        },
      ],
    },
    {
      id: 'ml-trees-ensembles',
      title: 'Decision Trees & Ensembles',
      cluster: 'Modern Representations',
      layer: 2,
      summary: 'Axis-aligned splits, bagging variance reduction, and gradient-boosted residual correction.',
      difficulty: 'intermediate',
      relatedKeywords: ['tree', 'gini', 'entropy', 'random forest', 'bagging', 'boosting', 'xgboost'],
      subtopics: [
        {
          id: 'ml-trees-forests-boosting',
          title: 'From Single Trees to Forests & Gradient Boosting',
          estimatedMinutes: 10,
          keyTakeaways: [
            'Single deep trees overfit easily; Random Forests average diverse trees (bagging) to cut variance.',
            'Gradient Boosting builds trees sequentially, each correcting residuals left by prior trees (cutting bias).',
          ],
          byLevel: {
            beginner: {
              summary: 'Asking smart 20-questions flowcharts, then teaming up hundreds of trees.',
              coreIdea:
                'A decision tree plays 20-Questions ("Is age > 30?"). One deep tree memorizes quirks, so Random Forest asks 100 slightly different trees to vote, while Boosting lets each new tree fix past mistakes.',
              analogy:
                'Bagging = averaging 50 independent judges; Boosting = a relay team where each runner makes up lost ground.',
              visualMentalModel: 'Random Forest: Parallel Diverse Trees -> Vote | Boosting: Tree1 + Tree2(residuals) + ...',
              handsOnExample:
                'On tabular CSV data with mixed numbers and categories, gradient boosted trees often beat un-tuned deep nets.',
              firstPrinciplesNote:
                'Bagging lowers variance proportional to (1 - correlation) across bootstrap trees; boosting performs functional gradient descent.',
              pitfalls: ['Expecting decision trees to extrapolate linear trends outside seen min/max feature ranges.'],
              checkQuestion: 'Why do decision trees struggle to extrapolate beyond the training range?',
            },
            intermediate: {
              summary: 'Gini impurity, feature subsampling, and shrinkage in GBDTs.',
              coreIdea:
                'Random Forests subsample both rows and columns at each split so dominant predictors don’t make every tree identical. GBDTs fit shallow weak learners to negative loss gradients scaled by learning rate.',
              analogy:
                'If one loud expert always speaks first, hiding random features per split lets quieter clues contribute.',
              visualMentalModel: 'F_m(x) = F_{m-1}(x) + η * h_m(x) fitting -∂L/∂F.',
              handsOnExample:
                'Use `max_depth=4..6` with low learning rate and early stopping on tabular validation loss.',
              firstPrinciplesNote:
                'Boosting reduces bias iteratively via additive basis expansion in function space.',
              pitfalls: ['Growing boosting trees too deep without subsampling or learning-rate shrinkage.'],
              checkQuestion: 'Why does Random Forest randomize candidate features at every split?',
            },
            advanced: {
              summary: 'Second-order Newton boosting and histogram split acceleration.',
              coreIdea:
                'XGBoost/LightGBM approximate loss via second-order Taylor expansions (gradient g and Hessian h), giving closed-form leaf weights `-G / (H + λ)` and gain criteria.',
              analogy:
                'Knowing both slope and curvature lets each leaf jump cleanly toward optimal correction in one step.',
              visualMentalModel: 'w_leaf* = -Σg_i / (Σh_i + λ)',
              handsOnExample:
                'Enable monotonic constraints when domain rules require higher credit risk scores for higher default flags.',
              firstPrinciplesNote:
                'Histogram binning cuts split-finding complexity from O(N log N) to O(B) per feature.',
              pitfalls: ['Target leakage inside high-cardinality categorical split statistics.'],
              checkQuestion: 'How do second-order gradients help leaf weight estimation in XGBoost?',
            },
          },
        },
      ],
    },
    {
      id: 'ml-neural-networks',
      title: 'Neural Networks & Backpropagation',
      cluster: 'Modern Representations',
      layer: 3,
      summary: 'Stacked non-linear feature learning trained end-to-end via the chain rule.',
      difficulty: 'intermediate',
      relatedKeywords: ['neural', 'mlp', 'relu', 'activation', 'backprop', 'chain rule', 'hidden'],
      subtopics: [
        {
          id: 'ml-activations-backprop',
          title: 'Non-Linearity, Layers & Backpropagation',
          estimatedMinutes: 10,
          keyTakeaways: [
            'Without non-linear activations (ReLU/GELU), stacked linear layers collapse into a single linear map.',
            'Backpropagation applies the calculus chain rule efficiently from loss backward through cached forward activations.',
          ],
          byLevel: {
            beginner: {
              summary: 'Stacking simple detectors so each layer recognizes richer concepts.',
              coreIdea:
                'Early neurons notice edges, middle neurons notice shapes (ears, wheels), and late neurons recognize cats vs. bikes. Backpropagation blames each connection proportionally for mistakes.',
              analogy:
                'An assembly line where quality control traces a defect backward so each station adjusts just its part.',
              visualMentalModel: 'Input -> [Linear + ReLU] -> [Linear + ReLU] -> Output -> Loss -> Backprop.',
              handsOnExample:
                'Verify why removing ReLU between two Dense layers gives identical accuracy to one single layer.',
              firstPrinciplesNote:
                'Universal approximation holds only with non-polynomial activations between affine transforms.',
              pitfalls: ['Forgetting non-linearities or initializing all weights to zero (symmetry trap).'],
              checkQuestion: 'Why must weights be initialized randomly rather than all zeros?',
            },
            intermediate: {
              summary: 'Reverse-mode autodiff, vanishing gradients, and residual skips.',
              coreIdea:
                'Reverse-mode autodiff computes gradients with respect to millions of parameters in one backward pass. Skip connections (`x + F(x)`) preserve gradient flow across deep stacks.',
              analogy:
                'Residual connections act like an express highway letting gradients bypass congested local roads.',
              visualMentalModel: 'y = x + F(x)  ==>  ∂y/∂x = I + ∂F/∂x.',
              handsOnExample:
                'Add LayerNorm/BatchNorm and residual skips when deeper networks stall during training.',
              firstPrinciplesNote:
                'Reverse-mode autodiff costs O(forward_ops) regardless of parameter count P, unlike forward-mode O(P).',
              pitfalls: ['Saturating sigmoid units causing exponential gradient decay across depth.'],
              checkQuestion: 'How do residual connections prevent gradients from vanishing?',
            },
            advanced: {
              summary: 'Normalization placement (Pre-LN), Jacobians, and activation variance.',
              coreIdea:
                'He/Xavier initialization preserves activation variance across depth, while Pre-LayerNorm stabilizes residual stream norms at scale.',
              analogy:
                'Calibrating gain at every audio stage prevents signals from either clipping into noise or fading into silence.',
              visualMentalModel: 'Var(W*x) = n_in * Var(W) * Var(x) -> set Var(W) = 2/n_in for ReLU.',
              handsOnExample:
                'Audit gradient norms per layer to detect dead ReLUs or exploding residual branches.',
              firstPrinciplesNote:
                'Jacobian singular values near 1 support dynamical isometry across deep compositions.',
              pitfalls: ['Post-LN architectures diverging without aggressive learning-rate warmup.'],
              checkQuestion: 'Why does ReLU initialization scale variance by 2/n_in instead of 1/n_in?',
            },
          },
        },
      ],
    },
    {
      id: 'ml-attention-transformers',
      title: 'Embeddings & Self-Attention',
      cluster: 'Modern Representations',
      layer: 3,
      summary: 'Vector meaning spaces and dynamic Query-Key-Value routing across sequence tokens.',
      difficulty: 'advanced',
      relatedKeywords: ['embedding', 'attention', 'transformer', 'query', 'key', 'value', 'softmax'],
      subtopics: [
        {
          id: 'ml-self-attention',
          title: 'Embeddings & Scaled Dot-Product Attention',
          estimatedMinutes: 11,
          keyTakeaways: [
            'Embeddings map discrete tokens or concepts into continuous geometry where similarity reflects meaning.',
            'Self-attention lets each token dynamically pull relevant context from any other token via Query-Key matching.',
          ],
          byLevel: {
            beginner: {
              summary: 'Looking up which words in a sentence matter most to understanding each word.',
              coreIdea:
                'In "The trophy didn’t fit in the suitcase because **it** was too big," attention lets "it" link strongly back to "trophy" based on meaning.',
              analogy:
                'A student searching a library index: your question (Query) checks book tags (Keys) and blends the best pages (Values).',
              visualMentalModel: 'Query · Key -> Relevance Weights (Softmax) -> Weighted Sum of Values.',
              handsOnExample:
                'Notice how changing "big" to "small" shifts attention weight from "trophy" to "suitcase".',
              firstPrinciplesNote:
                'Attention computes dynamic, input-dependent routing weights rather than fixed positional filters.',
              pitfalls: ['Thinking attention has built-in word order awareness without positional encodings.'],
              checkQuestion: 'Why do transformers need positional encodings?',
            },
            intermediate: {
              summary: 'Q/K/V projections, sqrt(d_k) scaling, and multi-head specialization.',
              coreIdea:
                'Dividing `Q K^T` by `sqrt(d_k)` keeps dot-product variance near 1 before softmax so gradients don’t vanish. Multiple heads attend simultaneously to syntax, coreference, and semantics.',
              analogy:
                'Having 8 specialized readers underline different connections—grammar, pronouns, causes—in parallel.',
              visualMentalModel: 'Attention(Q,K,V) = softmax(Q K^T / sqrt(d_k)) V',
              handsOnExample:
                'Apply causal masking (-∞ above the diagonal) so autoregressive decoders cannot peek at future tokens.',
              firstPrinciplesNote:
                'Dot products grow in variance linearly with dimension d_k under unit-variance vectors.',
              pitfalls: ['Forgetting causal masks during autoregressive next-token training.'],
              checkQuestion: 'What breaks if you omit the `sqrt(d_k)` scaling factor?',
            },
            advanced: {
              summary: 'Quadratic context cost, KV caching, and rotary embeddings.',
              coreIdea:
                'Standard self-attention incurs O(N^2) time/memory in sequence length N; autoregressive generation mitigates re-computation via KV caching, while RoPE encodes relative offsets directly inside Q/K rotations.',
              analogy:
                'Saving indexed notes (KV cache) for previous paragraphs so each new word only compares against stored cards.',
              visualMentalModel: 'Prefill O(N^2) -> Decode O(N) per step via cached K,V.',
              handsOnExample:
                'Calculate KV cache memory growth across context window N, layers L, and heads H.',
              firstPrinciplesNote:
                'Inner products of rotated vectors depend strictly on relative offset (m - n).',
              pitfalls: ['Ignoring KV-cache memory bandwidth bottlenecks during long-context inference.'],
              checkQuestion: 'Why is autoregressive token decoding typically memory-bandwidth bound?',
            },
          },
        },
      ],
    },
  ],
  edges: [
    {
      id: 'e-ml-1',
      from: 'ml-data-features',
      to: 'ml-linear-models',
      relation: 'requires',
      label: 'Features feed weighted models',
    },
    {
      id: 'e-ml-2',
      from: 'ml-data-features',
      to: 'ml-loss-gradient-descent',
      relation: 'requires',
      label: 'Clean splits prevent leaky optimization',
    },
    {
      id: 'e-ml-3',
      from: 'ml-linear-models',
      to: 'ml-loss-gradient-descent',
      relation: 'enables',
      label: 'Weights optimize via gradients',
    },
    {
      id: 'e-ml-4',
      from: 'ml-loss-gradient-descent',
      to: 'ml-overfitting-regularization',
      relation: 'requires',
      label: 'Optimization must be regularized',
    },
    {
      id: 'e-ml-5',
      from: 'ml-overfitting-regularization',
      to: 'ml-validation-metrics',
      relation: 'related',
      label: 'Generalization is measured by metrics',
    },
    {
      id: 'e-ml-6',
      from: 'ml-data-features',
      to: 'ml-trees-ensembles',
      relation: 'enables',
      label: 'Tabular features split cleanly in trees',
    },
    {
      id: 'e-ml-7',
      from: 'ml-linear-models',
      to: 'ml-neural-networks',
      relation: 'requires',
      label: 'Neurons stack linear + non-linear layers',
    },
    {
      id: 'e-ml-8',
      from: 'ml-loss-gradient-descent',
      to: 'ml-neural-networks',
      relation: 'requires',
      label: 'Backprop extends gradient descent',
    },
    {
      id: 'e-ml-9',
      from: 'ml-trees-ensembles',
      to: 'ml-neural-networks',
      relation: 'contrasts_with',
      label: 'Axis-splits vs smooth representation learning',
    },
    {
      id: 'e-ml-10',
      from: 'ml-neural-networks',
      to: 'ml-attention-transformers',
      relation: 'requires',
      label: 'Deep layers power self-attention',
    },
  ],
  practiceItems: [
    {
      id: 'ml-q-leakage',
      format: 'mcq',
      conceptId: 'ml-data-features',
      difficulty: 'beginner',
      isChallenge: false,
      prompt:
        'You compute the mean and standard deviation across your ENTIRE dataset before splitting into training and test sets. What risk does this introduce?',
      options: [
        {
          id: 'a',
          label: 'Data leakage: test-set distribution statistics influence training normalization',
          distractorFeedback: '',
        },
        {
          id: 'b',
          label: 'Underfitting: normalization removes predictive variance from features',
          distractorFeedback:
            'Scaling changes units, not signal—the real bug is peeking at test-set statistics before splitting.',
        },
        {
          id: 'c',
          label: 'Gradient explosion: standardized features always have larger slopes',
          distractorFeedback:
            'Standardization actually stabilizes gradients! The issue here is leaking test information into preprocessing.',
        },
      ],
      correctOptionId: 'a',
      explanation:
        'All preprocessing statistics (mean, std, encoders, imputation) must be fit strictly on the training fold and then applied to validation and test data.',
    },
    {
      id: 'ml-q-lr',
      format: 'mcq',
      conceptId: 'ml-loss-gradient-descent',
      difficulty: 'beginner',
      isChallenge: false,
      prompt:
        'During gradient descent, your loss jumps rapidly higher every iteration instead of decreasing. Which adjustment is the best first check?',
      options: [
        {
          id: 'a',
          label: 'Increase the learning rate 10x to escape the hill faster',
          distractorFeedback:
            'A larger step makes overshooting the valley even worse, pushing loss higher.',
        },
        {
          id: 'b',
          label: 'Decrease the learning rate so parameter updates stop overshooting the minimum',
          distractorFeedback: '',
        },
        {
          id: 'c',
          label: 'Remove the bias term so weights remain centered at zero',
          distractorFeedback:
            'Removing bias restricts the model’s offset and does not fix an unstable optimization step size.',
        },
      ],
      correctOptionId: 'b',
      explanation:
        'Diverging loss is a classic symptom of a learning rate that overshoots the curvature of the loss valley.',
    },
    {
      id: 'ml-text-overfit',
      format: 'text',
      conceptId: 'ml-overfitting-regularization',
      difficulty: 'intermediate',
      isChallenge: false,
      prompt:
        'Explain in your own words how you diagnose overfitting from training vs. validation metrics, and name two ways to reduce it.',
      guidance:
        'Mention the gap between training and validation performance plus concrete remedies such as regularization, dropout, more data, or early stopping.',
      expectedKeyConcepts: ['training', 'validation', 'gap', 'memorize', 'regularization', 'early stopping', 'dropout', 'data'],
      sampleStrongAnswer:
        'Overfitting shows up as a wide gap where training error is very low while validation error stays high or starts climbing, meaning the model memorized sample noise. You can reduce it using L2/L1 regularization, early stopping, dropout, or collecting more diverse training data.',
      explanation:
        'Diagnosing bias vs. variance starts by comparing training error against unseen validation error, then choosing either more capacity (high bias) or stronger constraints/data (high variance).',
    },
    {
      id: 'ml-voice-precision-recall',
      format: 'voice',
      conceptId: 'ml-validation-metrics',
      difficulty: 'intermediate',
      isChallenge: false,
      prompt:
        'Speak (or review your transcript) explaining why accuracy alone can mislead on a rare-fraud dataset, and how precision and recall tell a clearer story.',
      guidance:
        'Aim to explain class imbalance, false negatives vs. false positives, and why precision or recall matters.',
      expectedKeyConcepts: ['imbalance', 'rare', 'precision', 'recall', 'false positive', 'false negative', 'accuracy'],
      sampleStrongAnswer:
        'If only 1% of transactions are fraud, predicting legitimate on everything gives 99% accuracy while missing every fraud case. Recall shows how much real fraud we caught, and precision shows how many alerts were truly fraud rather than false alarms.',
      explanation:
        'Precision and recall separate missed detections (false negatives) from false alarms (false positives) when class priors are skewed.',
    },
    {
      id: 'ml-puzzle-seq-pipeline',
      format: 'puzzle',
      puzzleKind: 'sequence',
      conceptId: 'ml-data-features',
      difficulty: 'beginner',
      isChallenge: false,
      title: 'Leak-Free ML Workflow Order',
      prompt: 'Arrange these steps into the clean, leakage-free machine learning workflow.',
      items: [
        { id: 's1', text: 'Split dataset into Train, Validation, and Sealed Test sets' },
        { id: 's2', text: 'Fit feature scalers and encoders on Train split only' },
        { id: 's3', text: 'Train candidate models and tune hyperparameters using Validation' },
        { id: 's4', text: 'Evaluate the final chosen pipeline once on Sealed Test' },
      ],
      correctOrder: ['s1', 's2', 's3', 's4'],
      explanation:
        'Splitting comes BEFORE fitting scalers/encoders so no validation or test statistics leak into training.',
    },
    {
      id: 'ml-puzzle-match-concepts',
      format: 'puzzle',
      puzzleKind: 'match',
      conceptId: 'ml-trees-ensembles',
      difficulty: 'intermediate',
      isChallenge: false,
      title: 'Match the Method to Its Core Mechanism',
      prompt: 'Pair each ML mechanism with what it primarily accomplishes.',
      pairs: [
        {
          id: 'p1',
          left: 'Random Forest (Bagging)',
          right: 'Trains parallel bootstrap trees to lower variance',
        },
        {
          id: 'p2',
          left: 'Gradient Boosting',
          right: 'Adds sequential trees that correct prior residual errors',
        },
        {
          id: 'p3',
          left: 'L1 (Lasso) Penalty',
          right: 'Encourages sparse feature weights by driving weak weights to zero',
        },
        {
          id: 'p4',
          left: 'Scaled Self-Attention',
          right: 'Routes context dynamically across tokens via Query-Key scores',
        },
      ],
      explanation:
        'Understanding *why* each tool works (variance reduction vs. residual bias correction vs. sparsity vs. dynamic routing) makes choosing algorithms intuitive.',
    },
    buildCrosswordPuzzle({
      id: 'ml-crossword-core',
      conceptId: 'ml-neural-networks',
      difficulty: 'intermediate',
      title: 'ML Foundations Crossword',
      prompt: 'Solve the intersecting vocabulary puzzle linking optimization, generalization, and neural nets.',
      explanation:
        'Every term here corresponds directly to nodes in your Machine Learning Knowledge Graph.',
      words: [
        {
          answer: 'GRADIENT',
          clue: 'Vector pointing toward steepest increase of loss',
          conceptId: 'ml-loss-gradient-descent',
          explanation: 'Gradient descent steps opposite this vector to reduce error.',
        },
        {
          answer: 'SIGMOID',
          clue: 'S-shaped function mapping linear scores into (0, 1) probability',
          conceptId: 'ml-linear-models',
          explanation: 'Used in binary logistic regression to output calibrated class probabilities.',
        },
        {
          answer: 'BIAS',
          clue: 'Constant offset term in w·x + b, or systematic underfitting error',
          conceptId: 'ml-overfitting-regularization',
          explanation: 'Both an architectural shift and the error from overly rigid assumptions.',
        },
        {
          answer: 'RELU',
          clue: 'Popular activation function defined as max(0, x)',
          conceptId: 'ml-neural-networks',
          explanation: 'Injects non-linearity cleanly without saturating positive activations.',
        },
        {
          answer: 'RECALL',
          clue: 'Share of actual positives successfully caught by a classifier',
          conceptId: 'ml-validation-metrics',
          explanation: 'Crucial metric when false negatives carry high cost.',
        },
        {
          answer: 'LEAKAGE',
          clue: 'Bug when evaluation or future information sneaks into training',
          conceptId: 'ml-data-features',
          explanation: 'Inflates validation scores artificially before failing in production.',
        },
      ],
    }),
    {
      id: 'ml-challenge-attention',
      format: 'text',
      conceptId: 'ml-attention-transformers',
      difficulty: 'advanced',
      isChallenge: true,
      prompt:
        'Optional Mastery Challenge: Why does self-attention divide Q·Kᵀ by √d_k before softmax, and what goes wrong at large embedding dimension d_k if you omit it?',
      guidance:
        'Connect dot-product variance growth, extreme softmax logits, and vanishing gradients.',
      expectedKeyConcepts: ['variance', 'dot product', 'softmax', 'saturate', 'gradient', 'vanish', 'dimension'],
      sampleStrongAnswer:
        'As key dimension d_k grows, dot products between unit-variance Query and Key vectors grow in variance proportionally to d_k (standard deviation √d_k). Large positive/negative logits push softmax into flat extreme regions near 0 and 1, causing gradients to vanish. Dividing by √d_k restores unit variance.',
      explanation:
        'Scaling preserves unit variance prior to softmax, keeping attention distributions smooth enough for healthy gradient flow.',
    },
  ],
};
