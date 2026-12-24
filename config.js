// ============================================================================
// CẤU HÌNH TRUNG TÂM - GIÁNG SINH CHO BÉ ỈN
// Anh có thể mở file này bằng Notepad để tự sửa:
//   - Mật mã mở khóa (mặc định: "2512")
//   - Tên người nhận, lời thoại, lời chúc Giáng Sinh
//   - Đường dẫn ảnh kỷ niệm trong thư mục assets/photos/
//   - Nhạc nền trong thư mục assets/music/bgm.mp3
// ============================================================================

export const CONFIG = {
  recipientName: "Bé Ỉn",
  senderName: "Anh",

  intro: {
    badge: "Món quà đặc biệt mùa đông",
    title: "Giáng Sinh Cho Bé iu",
    subtitle: "Một khu rừng tuyết trắng và điều bất ngờ nhỏ anh chuẩn bị riêng cho bé ❄️🎄",
    startButton: "Bắt đầu hành trình ❄️",
  },

  audio: {
    // Nếu anh thả file nhạc MP3 vào thư mục assets/music/bgm.mp3 thì web sẽ tự phát bài đó.
    // Nếu chưa có file, web tự phát nhạc hộp Giáng Sinh nhẹ nhàng tích hợp sẵn.
    customMusicUrl: "./assets/music/bgm.mp3",
    volume: 0.45,
  },

  // ==========================================================================
  // TRANG 1: MAP TUYẾT 3D ĐI DẠO (Lấy cảm hứng từ @panbap369)
  // ==========================================================================
  scene1: {
    panelTitle: "Khu Rừng Tuyết Trắng",
    playerName: "Bé Ỉn 🐽",
    companionName: "Sion",
    companionLines: [
      "bé iu đi theo anh nào",
      "bé mở hộp quà ra đi :>",
    ],
    snowmanHint: "Hộp quà bí mật đang chờ bé ở ngay trước cây thông đó! ⛄",
    giftPromptText: "🎁 Mở hộp quà (nhấn E hoặc chạm)",
    pathPhotos: [
      {
        src: "./pictures/2743bf6660dce082b9cd.jpg",
        title: "Cùng Nhau Bước Đi",
        caption: "Con đường tuyết trắng lung linh ánh đèn dẫn lối hai đứa mình tới điều bất ngờ.",
      },
      {
        src: "./pictures/b335dc282f7cac22f56d.jpg",
        title: "Chiều Tan Trường",
        caption: "Chỉ cần được đứng cạnh em, ngày bình thường nào cũng hóa dịu dàng.",
      },
      {
        src: "./pictures/ffbe84974ec3cd9d94d2.jpg",
        title: "Nhớ cặp má banh bao của bé iu",
        caption: "Chúc nụ cười đáng yêu này luôn luôn rạng rỡ.",
      },
      {
        src: "./pictures/b84a3505ff517c0f2540.jpg",
        title: "Chọt má bé iu",
        caption: "Gặp được em là niềm may mắn nhất của anh",
      },
      {
        src: "./pictures/IMG_20250524_223911.jpg",
        title: "Nắm Chặt Tay Nhau",
        caption: "Đi thêm vài bước nữa là tới cây thông lớn nhất và món quà bí mật rồi.",
      },
    ],
  },

  // ==========================================================================
  // TRANG 2: MẬT MÃ -> SAO VÀNG -> CÂY THÔNG & MỞ QUÀ (Lấy cảm hứng từ @dr.gifter306)
  // ==========================================================================
  scene2: {
    passcode: {
      code: "2512", // Đổi mật mã 4 số tại đây (ví dụ ngày sinh nhật hoặc ngày kỷ niệm)
      title: "MERRY CHRISTMAS",
      subtitle: "Nhập mật mã đặc biệt của bé ỉn (4 số)",
      wrongHint: "Sai rồi bé iu ơi! Gợi ý: Ngày lễ Giáng Sinh đó (2512) 🎄",
      photo: "./pictures/%E1%BA%A3nh%20g%E1%BB%ADi%20b%C3%A9%20%E1%BB%89n%20%E1%BB%9F%20trang%20nh%E1%BA%ADp%20m%E1%BA%ADt%20kh%E1%BA%A9u.jpg",
      photoCaption: "Gửi Bé Iu ❄️",
    },

    starIntro: {
      title: "MERRY CHRISTMAS",
      subtitle: "May your Christmas be filled with magic and joy",
    },

    snowmanMessages: [
      "Xin chào, người đặc biệt ❄️",
      "Giáng Sinh an lành nhé, em bé của anh! 🎄",
      "Hãy mở từng hộp quà để xem lời chúc nha 🎁",
      "Bấm vào các tấm ảnh trên cây thông cũng phóng to được đó ✨",
    ],

    // 6 ảnh treo lấp lánh trên cây thông ở Trang 2
    treePhotos: [
      {
        src: "./pictures/IMG_20250524_223911.jpg",
        title: "Nắm tay em thật chặt",
        caption: "Từng khoảnh khắc ngọt ngào bên bé iu anh đều muốn giữ mãi.",
      },
      {
        src: "./pictures/without-qr-merged-image-1752478203591.png",
        title: "Cặp Đôi Siêu Ngầu",
        caption: "Mong bé iu mỗi ngày đều bình an, vui vẻ và thật nhiều tiếng cười.",
      },
      {
        src: "./pictures/ffbe84974ec3cd9d94d2.jpg",
        title: "Siêu cấp đáng iu",
        caption: "Mỗi bông tuyết rơi là một lời chúc ngọt ngào anh gửi tới em.",
      },
      {
        src: "./pictures/IMG_20250525_114913.jpg",
        title: "Sắc Đỏ Mùa Đông",
        caption: "Đêm an lành, ấm áp và ngập tràn hạnh phúc bên bé.",
      },
      {
        src: "./pictures/b2a4b6317b65f83ba174.jpg",
        title: "Slayy",
        caption: "Yêu em lắm đí!",
      },
      {
        src: "./pictures/09822571ee256d7b3434.jpg",
        title: "Cục cítt",
        caption: "Tất cả điều dịu dàng nhất anh đều muốn gói gọn tặng em.",
      },
    ],

    // 4 hộp quà quanh gốc cây thông ở Trang 2
    // - Hộp đầu tiên (type: "letter"): mở ra bức thư chúc Giáng Sinh chạy chữ dần
    // - 3 hộp còn lại (type: "memory"): mở ra ảnh kỷ niệm + lời nhắn riêng
    gifts: [
      {
        id: "gift-letter",
        type: "letter",
        label: "Hộp Quà Thư Chúc",
        color: "#e11d48",
        ribbonColor: "#fde047",
        title: "Gửi Bé Ỉn Của Anh 🎄",
        letterText:
          "Hôm nay đã là ngày 24/12 Ngày lễ Giáng Sinh.\n\n" +
          "Anh chúc cho em bé nhỏ của anh có một ngày lễ Giáng Sinh thật vui vẻ và hạnh phúc. Mong em luôn khỏe mạnh, bình an và xinh đẹp hơn mỗi ngày. Chúc cho những điều tốt đẹp sẽ luôn đến với chúng ta.\n\n" +
          "Và cũng thật xin lỗi em vì ngày lễ Noel này anh không thể ở bên cạnh và dành tặng cho em những điều tốt đẹp.\n\n" +
          "Anh xin lỗi bé iu của anh vì đã để em thiệt thòi nhiều rồi.\n\n" +
          "Nhưng chúng ta cùng cố gắng em nhé, nhớ em, yêu em và mãi mãi yêu em. Ngày gặp nhau anh muốn ôm bé thật lâuuuuuuuu.\n\n" +
          "...\n\n" +
          "Nhớ lắm, yêu lắm, thương lắm bé ỉn đang eo của anh",
        signature: "— Thương bé ỉn thật nhiều —",
      },
      {
        id: "gift-memory-1",
        type: "memory",
        label: "Hộp Quà Kỷ Niệm 1",
        color: "#2563eb",
        ribbonColor: "#f8fafc",
        title: "Khoảnh Khắc Bên Em 💕",
        photo: "./pictures/kho%E1%BA%A3ng%20kh%E1%BA%AFc%20k%E1%BB%89%20ni%E1%BB%87m%201%20%E1%BB%9F%20map%202.jpg",
        message:
          "Cảm ơn bé iu vì đã xuất hiện và làm cho những ngày bình thường của anh trở nên thật đặc biệt.",
      },
      {
        id: "gift-memory-2",
        type: "memory",
        label: "Hộp Quà Kỷ Niệm 2",
        color: "#16a34a",
        ribbonColor: "#ef4444",
        title: "Khoảnh Khắc Bên Em ❄️",
        photo: "./pictures/kho%E1%BA%A3ng%20kh%E1%BA%AFc%20k%E1%BB%89%20ni%E1%BB%87m%202%20%E1%BB%9F%20map%202.jpg",
        message:
          "Bên em luôn là những khoảng khắc hạnh phúc nhất của anh.",
      },
      {
        id: "gift-tulip",
        type: "bouquet",
        label: "Hộp Quà Bó Hoa Tulip",
        color: "#f472b6",
        ribbonColor: "#fef3c7",
        title: "Bó Hoa Tulip Dành Cho Em 🌷",
        brandText: "For Bé Ỉn",
        finaleMessage: "I love you",
      },
    ],

    bigGift: {
      lockedToast: "Mở hết 4 hộp quà nhỏ trước nha em bé! ({opened}/{total}) 🎁",
      unlockedSnowmanMsg:
        "Hộp quà lớn ở giữa đã mở khóa rồi! Chạm vào để bay vào thế giới bí mật nha ✨🎁",
      unlockedBadgeText: "✨ Đã mở 4/4 — Chạm hộp quà lớn ở giữa!",
    },
  },

  // ==========================================================================
  // TRANG 3: CÂY THÔNG HỒNG NỔ TUNG + TƯƠNG TÁC CỬ CHỈ TAY & TRÁI TIM ĐẬP
  // ==========================================================================
  scene3: {
    introTitle: "Merry Christmas",
    introTo: "To: Em bé Vân Anh",
    headerTitle: "Merry Christmas",
    bottomSubtitle: "Giáng sinh an lành nhé, em bé Vân Anh ✨",
    heartTitle: "MERRY CHRISTMAS",
    heartSubtitle: "Yêu em bé Vân Anh thật nhiều ❤️",
    polaroids: [
      {
        src: "./pictures/Messenger_creation_E51CE9A7-1098-4493-8AD7-6E77360C0BFC.jpeg",
        title: "Góc Quán Ấm Áp",
        caption: "Ánh đèn vàng và nụ cười xinh của bé ✨",
      },
      {
        src: "./pictures/flippedIMG0008.jpg",
        title: "Nụ Hôn Ngọt Ngào",
        caption: "Mùa Giáng Sinh này anh vẫn yêu em rấc nhìu ❄️",
      },
      {
        src: "./pictures/flippedIMG0007.jpg",
        title: "Anh & Bé Ỉn",
        caption: "Mình tiếp tục đồng hành cùng nhau nữa nha bé 🎄",
      },
      {
        src: "./pictures/flippedIMG0001.jpg",
        title: "Ôm Em Thật Chặt",
        caption: "Có em mùa đông không lạnh 💕",
      },
      {
        src: "./pictures/IMG_20250526_114308.jpg",
        title: "Thanh Xuân Có Em",
        caption: "Nắm chặt tay em đi qua những ngày thanh xuân 🤍",
      },
      {
        src: "./pictures/e511c4400a14894ad005.jpg",
        title: "Ánh Nhìn Dịu Dàng",
        caption: "Cảm ơn bé đã luôn bên anh ❤️",
      },
      {
        src: "./pictures/9595fe5222e8a2b6fbf9 (1).jpg",
        title: "Thanh xuân bên em",
        caption: "Chỉ cần ở cạnh em, anh không còn muộn phiền ⛄",
      },
      {
        src: "./pictures/IMG_20250525_114913.jpg",
        title: "Chu Môi Đáng Yêu",
        caption: "Giáng Sinh an lành nhé bé đáng yêu 🎁",
      },
    ],
  },
};
