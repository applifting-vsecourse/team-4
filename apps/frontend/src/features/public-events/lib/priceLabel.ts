/** The cheapest term's price, "od …" when the terms differ in price. */
export const priceLabel = ({ amount, isRange }: { amount: string; isRange: boolean }) =>
  isRange ? `od ${amount}` : amount
