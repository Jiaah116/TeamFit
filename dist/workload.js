(function (root) {
  function cloneMembers(members) {
    return members.map((member) => ({ ...member }));
  }

  function createWorkloadStore(defaultMembers) {
    const reviews = new Map();

    function load(reviewKey, committedHoursByMember = {}) {
      if (!reviewKey) throw new Error('A review key is required to load team workload.');
      if (reviews.has(reviewKey)) return cloneMembers(reviews.get(reviewKey));

      const members = cloneMembers(defaultMembers);
      Object.entries(committedHoursByMember).forEach(([id, hours]) => {
        const member = members.find((person) => person.id === Number(id));
        if (!member) throw new Error(`Unknown team member ID in workload preset: ${id}`);
        member.committedHours = Number(hours);
      });
      reviews.set(reviewKey, cloneMembers(members));
      return members;
    }

    function save(reviewKey, members) {
      if (!reviewKey) throw new Error('A review key is required to save team workload.');
      reviews.set(reviewKey, cloneMembers(members));
    }

    return { load, save };
  }

  const api = { createWorkloadStore };
  if (typeof module !== 'undefined') module.exports = api;
  root.TeamFitWorkload = api;
})(typeof window !== 'undefined' ? window : globalThis);
