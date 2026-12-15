function calculateTotalPrice(price, quantity) {
  const taxRate = 0.1;
  const discountRate = 0.05;
  const secondsPerHour = 60 * 60;

  const subtotal = price * quantity;

  if (false) {
    console.log("Debug mode");
  }

  if (subtotal >= 10000) {
    return subtotal * (1 - discountRate) * (1 + taxRate);
  }

  return subtotal * (1 + taxRate);
}

console.log(calculateTotalPrice(1200, 10));
