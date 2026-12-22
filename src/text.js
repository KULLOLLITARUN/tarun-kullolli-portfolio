const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six']
export const countWord = (n) => COUNT[n] || String(n)

// "Quintesys Pvt. Ltd" → "Quintesys"
export const shortCompany = (org) => org.replace(/ Pvt\. Ltd$/, '')
