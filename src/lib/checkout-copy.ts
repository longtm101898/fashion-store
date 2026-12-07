import type { Locale } from "./store";

const en = {
  collection: "ltm · Order studio", cart: "Your bag.", checkout: "Checkout", confirmation: "Order confirmed.",
  viewCart: "View bag", continueShop: "Continue shopping", remove: "Remove",
  decrease: "Decrease quantity", increase: "Increase quantity", quantity: "Quantity",
  subtotal: "Subtotal", shipping: "Shipping", total: "Total", summary: "Order summary",
  cartNote: "Shipping is calculated at checkout.", free: "Free",
  loading: "Loading your bag…", contact: "Contact", fullName: "Full name", email: "Email address", phone: "Phone number",
  address: "Shipping address", destination: "Destination", vn: "Vietnam", international: "Outside Vietnam",
  street: "Street address", ward: "Ward / commune", province: "Province / city", country: "Country",
  city: "City", region: "State / region (optional)", postal: "ZIP / postal code (if applicable)",
  shippingMethod: "Shipping method", paymentMethod: "Payment method",
  standard: "Standard delivery", express: "Express delivery", tracked: "International tracked delivery",
  cod: "Cash on delivery (COD)", vnpay: "VNPay", momo: "MoMo", card: "Card / Stripe",
  demo: "Preview only. No payment or delivery takes place. Use sample details; nothing you enter is saved or sent.",
  requiredNote: "All fields are required unless marked otherwise.",
  required: "Complete this field.", invalidEmail: "Enter a valid email address.",
  invalidPhone: "Enter a phone number with 7–15 digits.",
  checkFields: "Check the highlighted fields before placing your order.",
  placeOrder: "Place mock order", orderId: "Mock order number",
  thanks: "Thanks for trying checkout at ltm. No payment was taken and nothing will ship.",
  noOrder: "No mock order to show.",
};

const vi: typeof en = {
  collection: "ltm · Đặt hàng", cart: "Giỏ hàng của bạn.", checkout: "Thanh toán", confirmation: "Đã xác nhận đơn hàng.",
  viewCart: "Xem giỏ hàng", continueShop: "Tiếp tục mua sắm", remove: "Xoá",
  decrease: "Giảm số lượng", increase: "Tăng số lượng", quantity: "Số lượng",
  subtotal: "Tạm tính", shipping: "Phí giao hàng", total: "Tổng cộng", summary: "Tóm tắt đơn hàng",
  cartNote: "Phí giao hàng được tính khi thanh toán.", free: "Miễn phí",
  loading: "Đang tải giỏ hàng…", contact: "Thông tin liên hệ", fullName: "Họ và tên", email: "Địa chỉ email", phone: "Số điện thoại",
  address: "Địa chỉ giao hàng", destination: "Nơi giao hàng", vn: "Việt Nam", international: "Ngoài Việt Nam",
  street: "Số nhà, tên đường", ward: "Phường / xã", province: "Tỉnh / thành phố", country: "Quốc gia",
  city: "Thành phố", region: "Bang / vùng (không bắt buộc)", postal: "Mã bưu chính (nếu có)",
  shippingMethod: "Phương thức giao hàng", paymentMethod: "Phương thức thanh toán",
  standard: "Giao hàng tiêu chuẩn", express: "Giao hàng nhanh", tracked: "Giao hàng quốc tế có theo dõi",
  cod: "Thanh toán khi nhận hàng (COD)", vnpay: "VNPay", momo: "MoMo", card: "Thẻ / Stripe",
  demo: "Đây là bản giả lập, không thu tiền hay giao hàng. Hãy dùng thông tin mẫu; dữ liệu bạn nhập không được lưu hoặc gửi đi.",
  requiredNote: "Các trường đều bắt buộc trừ khi có ghi chú khác.",
  required: "Hãy điền thông tin này.", invalidEmail: "Hãy nhập địa chỉ email hợp lệ.",
  invalidPhone: "Hãy nhập số điện thoại có từ 7 đến 15 chữ số.",
  checkFields: "Kiểm tra các trường được đánh dấu trước khi đặt hàng.",
  placeOrder: "Đặt hàng giả lập", orderId: "Mã đơn hàng giả lập",
  thanks: "Cảm ơn bạn đã thử đặt hàng tại ltm. Bạn không bị trừ tiền và đơn hàng sẽ không được giao.",
  noOrder: "Không có đơn hàng giả lập để hiển thị.",
};

export const getCheckoutCopy = (locale: Locale) => locale === "vi" ? vi : en;
