# TeamFit Economic Calculations and Assumptions

## Purpose

This document translates the recorded exploratory time comparison into transparent, illustrative labor-time calculations. It is not a forecast, ROI claim, or business-case validation.

## Observed input data

The [Evaluation Test Log](evaluation-test-log.md#manual-baseline-comparison-and-participant-findings) records three manual/TeamFit review times in seconds:

| Run | Manual review | TeamFit review | Difference |
| --- | ---: | ---: | ---: |
| Project manager | 216 | 75 | 141 seconds |
| HR manager | 197 | 88 | 109 seconds |
| IT manager | 230 | 83 | 147 seconds |
| Total | 643 | 246 | 397 seconds |
| Mean per review | 214.3 | 82.0 | 132.3 seconds |

The observed mean difference is `132.3 / 3,600 = 0.0368` labor-hours per review, or approximately 2 minutes 12 seconds. The observed reduction relative to the manual mean is `132.3 / 214.3 = 61.7%`.

## Illustrative labor-value calculation

Because no participant pay rate, loaded labor cost, request volume, or adoption rate was collected, the examples below use transparent scenario assumptions rather than claims about TeamFit customers.

`Illustrative labor value per review = 0.0368 hours × assumed loaded hourly cost`

| Assumed loaded manager cost | Illustrative value per review | 20 reviews/month | 100 reviews/month |
| --- | ---: | ---: | ---: |
| $35/hour | $1.29 | $25.73 | $128.63 |
| $50/hour | $1.84 | $36.75 | $183.75 |
| $75/hour | $2.76 | $55.13 | $275.63 |

The monthly figures assume every review achieves the observed mean difference. They exclude development, onboarding, training, support, security review, Slack administration, rework, error costs, and any effects from incomplete or inaccurate workload data.

## AI and operating-cost assumptions

- The recorded manual tests did not run a paid live OpenAI interpretation request, so this evidence does not measure AI cost, latency, or output quality in production.
- OpenAI API usage may incur variable charges; no price is assumed here. Any pilot should measure request size, model usage, actual cost, and manager review time before calculating net value.
- The public demo uses synthetic data. A real Slack workspace, workload-data integration, or calendar integration may introduce setup and operating costs that are not represented in these examples.

## Interpretation and limitations

The three comparisons are exploratory: the request text, workload sheet, task order, and a predefined detail-caught checklist were not recorded. The calculations therefore show how an observed time difference could be translated under explicit assumptions; they do not prove savings, ROI, willingness to pay, or economic viability. A real pilot should use comparable requests, record all labor and integration costs, counterbalance task order, and measure quality as well as elapsed time.
