const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six']
export const countWord = (n) => COUNT[n] || String(n)
export const capital = (s) => s[0].toUpperCase() + s.slice(1)

// "Quintesys Pvt. Ltd" → "Quintesys"
export const shortCompany = (org) => org.replace(/ Pvt\. Ltd$/, '')
