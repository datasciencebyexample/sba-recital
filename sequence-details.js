const SEQUENCE_DETAIL_FIELDS = [
    ['costumes/notes', 'Costumes / Notes'],
    ['quick change1', 'Quick Change 1'],
    ['quick change2', 'Quick Change 2'],
    ['quick change_hallway', 'Hallway'],
    ['lineup_escort', 'Lineup / Escort'],
    ['boys', 'Boys'],
    ['parent_coordinator', 'Parent Coordinator']
];

function getSequenceDetails(item) {
    return SEQUENCE_DETAIL_FIELDS.flatMap(([key, label]) => {
        const value = typeof item[key] === 'string' ? item[key].trim() : '';
        return value ? [{ label, value: value.replace(/\\(?:r\\)?n/g, '\n') }] : [];
    });
}

function escapeSequenceText(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
