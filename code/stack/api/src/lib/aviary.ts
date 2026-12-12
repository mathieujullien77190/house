// Ce qui touche la volière (les perruches) : jamais touché par les gestes en bloc (mode vacances, absence, « éteindre toutes les lumières »).
/** Vrai si le nom ou la phrase contient « perruche » ou « volière ». */
export const isAviary = (text: string): boolean => /perruche|voli[eè]re/i.test(text)
