(() => {
  const demoRecords = Object.freeze({
    requestMessage: Object.freeze({
      scenarioId: 'missing',
      channel: '#spring-launch',
      sender: 'Client · Demo',
      text: 'Please create campaign graphics for our spring launch. The deadline and materials are still being confirmed.',
      sentAt: '2026-12-01T09:15:00-05:00'
    }),
    workloadUpdate: Object.freeze({
      scenarioId: 'candidate',
      memberName: 'Maya Chen',
      committedHours: null,
      availableHours: 10,
      dependency: null,
      presentationInputs: Object.freeze({
        dailyCapacity: 6,
        committedHours: 14,
        availabilityDaysBeforeStart: 1
      }),
      updatedAt: '2026-12-01T09:15:00-05:00'
    })
  });

  if (typeof module !== 'undefined') module.exports = demoRecords;
  if (typeof window !== 'undefined') window.TeamFitSlackDemoData = demoRecords;
})();
