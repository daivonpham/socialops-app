import type { TranslationShape } from '@/shared/i18n'
import type { appEnUS } from './en-US'

export const appViVN = {
  document: {
    title: 'SocialOps',
  },
  navigation: {
    allPlatforms: 'Tất cả nền tảng',
    overview: 'Tổng quan',
    planning: 'Lập kế hoạch',
    reports: 'Báo cáo',
    members: 'Thành viên',
    profile: 'Hồ sơ',
    workspaces: 'Workspace',
    plan: 'Gói hiện tại',
    invoices: 'Hoá đơn',
  },
  sections: {
    summary: 'Tổng quan',
    platforms: 'Nền tảng',
    account: 'Tài khoản',
    billing: 'Thanh toán',
  },
  placeholder: {
    comingSoon: 'Sắp ra mắt',
    description: 'Đây là màn hình tạm thời — tính năng {{title}} sẽ được phát triển sau.',
  },
  accessDenied: {
    title: 'Bạn không có quyền truy cập trang này',
    description:
      'Vai trò của bạn trong thương hiệu hiện tại không bao gồm khu vực này. Hãy chuyển sang thương hiệu khác hoặc liên hệ quản trị viên workspace.',
    workspaceDescription:
      'Vai trò của bạn trong workspace hiện tại không bao gồm khu vực này. Hãy liên hệ quản trị viên workspace.',
    goToAllPlatforms: 'Đi đến Tất cả nền tảng',
  },
  noBrand: {
    title: 'Chưa có thương hiệu được chọn',
    reportsDescription: 'Hãy tạo hoặc chọn một thương hiệu để xem báo cáo.',
  },
  sidebar: {
    collapse: 'Thu gọn thanh bên',
    expand: 'Mở rộng thanh bên',
  },
  topbar: {
    loading: 'Đang xử lý',
    openNavigation: 'Mở điều hướng',
    home: 'Trang chủ SocialOps',
    primaryNavigation: 'Điều hướng chính',
  },
  tour: {
    skip: 'Bỏ qua',
    replay: 'Xem hướng dẫn sử dụng',
    stepLabel: 'Bước {{current}}/{{total}}',
    finish: 'Bắt đầu thôi',
    welcome: {
      title: 'Chào mừng đến với SocialOps',
      description: 'Cùng xem nhanh mỗi phần trên màn hình dùng để làm gì.',
      points: {
        time: 'Chưa tới 1 phút',
        replay: 'Xem lại bất cứ lúc nào trong menu tài khoản',
      },
    },
    menu: {
      title: 'Menu',
      description: 'Đổi workspace, thương hiệu và mở các trang của ứng dụng.',
    },
    workspace: {
      title: 'Workspace',
      description: 'Không gian chung của nhóm bạn. Bấm để chuyển hoặc tạo workspace mới.',
    },
    brand: {
      title: 'Thương hiệu',
      description: 'Mọi số liệu đang hiện là của thương hiệu chọn ở đây.',
    },
    pages: {
      title: 'Hai trang chính',
      description: 'Có ở mỗi nền tảng bạn chọn bên thanh bên.',
      points: {
        overview: 'Tổng quan: số liệu của các kênh',
        plan: 'Lập kế hoạch: soạn, duyệt và lên lịch bài',
      },
    },
    notifications: {
      title: 'Thông báo',
      description: 'Bài chờ duyệt, bài đăng lỗi, kết nối sắp hết hạn… đều báo ở đây.',
    },
    account: {
      title: 'Tài khoản',
      description: 'Hồ sơ, mật khẩu, ngôn ngữ và nút xem lại hướng dẫn này.',
    },
    area: {
      title: 'Tài khoản của bạn',
      description: 'Hồ sơ, Workspace, gói và hoá đơn đều nằm trong này.',
    },
    summary: {
      title: 'Tất cả nền tảng',
      description: 'Số liệu gộp của mọi kênh để so sánh nhanh.',
    },
    platforms: {
      title: 'Từng nền tảng',
      description:
        'Kết nối tài khoản và làm việc riêng với từng nền tảng: Facebook, Instagram, TikTok. Số bên cạnh là số kênh đã kết nối.',
    },
    manage: {
      title: 'Quản lý',
      description: 'Bạn chỉ thấy mục mà vai trò của mình được dùng.',
      points: {
        reports: 'Báo cáo: xem và xuất số liệu',
        members: 'Thành viên: mời và phân quyền',
      },
    },
    collapse: {
      title: 'Thu gọn thanh bên',
      description: 'Thêm chỗ cho nội dung. Rê chuột vào để mở lại tạm thời.',
    },
    done: {
      title: 'Sẵn sàng rồi!',
      description: 'Bắt đầu với ba bước:',
      points: {
        platform: 'Chọn một nền tảng ở thanh bên',
        connect: 'Kết nối tài khoản mạng xã hội',
        plan: 'Lên kế hoạch cho bài đầu tiên',
      },
    },
  },
  account: {
    menu: 'Menu tài khoản',
    back: 'Về ứng dụng',
    profile: 'Trang cá nhân',
    plan: 'Gói của tôi',
    changePassword: 'Đổi mật khẩu',
    languageOption: 'Ngôn ngữ: {{language}}',
    signOut: 'Đăng xuất',
  },
  profile: {
    title: 'Trang cá nhân',
    subtitle: 'Quản lý thông tin cá nhân và bảo mật tài khoản.',
    tabsLabel: 'Các mục trong trang cá nhân',
    detailsTab: 'Thông tin cá nhân',
    passwordTab: 'Mật khẩu',
    connectionsTab: 'Kết nối',
    connectionsTitle: 'Tài khoản đã kết nối',
    connectionsDescription:
      'Các tài khoản bên ngoài SocialOps dùng thay bạn, như Google để xuất báo cáo.',
    detailsTitle: 'Thông tin cá nhân',
    detailsDescription: 'Thông tin được liên kết với tài khoản SocialOps của bạn.',
    name: 'Họ và tên',
    email: 'Địa chỉ email',
    language: 'Ngôn ngữ',
    editAvatar: 'Đổi ảnh đại diện',
    avatarPreview: 'Xem trước ảnh đại diện',
    avatarHint: 'JPEG, PNG hoặc WebP. Tối đa 5 MB.',
    avatarInvalid: 'Chỉ hỗ trợ JPEG, PNG hoặc WebP tối đa 5 MB.',
    avatarUploadError: 'Không thể cập nhật ảnh đại diện. Vui lòng thử lại.',
    avatarUploadSuccess: 'Ảnh đại diện đã được cập nhật.',
    saveError: 'Không thể lưu thông tin. Vui lòng thử lại.',
    saveSuccess: 'Thông tin cá nhân đã được cập nhật.',
    nameRequired: 'Nhập họ và tên',
    nameMin: 'Họ và tên phải có ít nhất 2 ký tự',
    nameMax: 'Họ và tên không được quá 120 ký tự',
    cancel: 'Hủy',
    save: 'Lưu thay đổi',
  },
  permissions: {
    manageChannels: 'Quản lý kênh',
    publishContent: 'Xuất bản nội dung',
    approveContent: 'Duyệt nội dung',
    publishDirect: 'Đăng không cần duyệt',
    manageWorkspace: 'Quản lý không gian làm việc',
    viewAnalytics: 'Xem phân tích',
    viewReports: 'Xem báo cáo',
    manageReports: 'Quản lý báo cáo',
    viewMembers: 'Xem thành viên',
    manageMembers: 'Quản lý thành viên',
    viewSettings: 'Xem cài đặt',
  },
} as const satisfies TranslationShape<typeof appEnUS>
