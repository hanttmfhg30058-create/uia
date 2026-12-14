import { BotMode, JetBotComponentSpec } from '../types/jetbot';

export const JETBOT_COMPONENTS: JetBotComponentSpec[] = [
  {
    id: 'rplidar',
    name: 'Cảm biến quét Laser RPLIDAR A1 (360°)',
    shortName: 'RPLIDAR A1',
    category: 'Cảm biến LiDAR tầng đỉnh',
    role: 'Quét tia laser 360° xung quanh robot để lập bản đồ không gian (SLAM), đo khoảng cách vật cản chính xác theo mọi hướng giúp robot tự hành tránh va chạm an toàn.',
    specs: [
      'Góc quét: 360° liên tục (truyền động dây đai)',
      'Tầm đo hiệu dụng: 0.15 m – 12 m',
      'Tần số lấy mẫu: 8.000 điểm/giây',
      'Giao tiếp: UART qua cổng USB Jetson Nano',
    ],
    connection: 'Lắp trên tấm đỡ tầng đỉnh phía trên Jetson Nano bằng 4 trụ đồng.',
    imageUrl:
      '/assets/aistudio/1797236060154_197370929512550053_3759662209380952117_b04bf7d6f34553a91af0ecdb3c49f22e_05fb3e04.jpg',
    photoCaption: 'Góc chụp từ trên đỉnh: Cụm RPLIDAR màu đen đặt ở tầng cao nhất.',
    explodedOffset: [0, 0.56, 0],
    focusOffset: [0.48, 0.56, 0.48],
  },
  {
    id: 'jetson_nano',
    name: 'NVIDIA Jetson Nano & Quạt tản nhiệt',
    shortName: 'Jetson Nano',
    category: 'Bộ xử lý AI trung tâm',
    role: 'Đóng vai trò "bộ não" xử lý hình ảnh từ camera và dữ liệu quét LiDAR theo thời gian thực, chạy mạng nơ-ron tích chập (CNN) để điều hướng tự động.',
    specs: [
      'GPU: 128-core NVIDIA Maxwell',
      'CPU: Quad-core ARM Cortex-A57 @ 1.43 GHz',
      'RAM: 4 GB LPDDR4 + Quạt tản nhiệt PWM',
      'Cổng kết nối: 4× USB 3.0, Ethernet, HDMI/DP',
    ],
    connection: 'Gắn trên bo mạch mở rộng Waveshare tại tầng giữa, làm mát bằng khối nhôm & quạt.',
    imageUrl:
      '/assets/aistudio/1797236054796_197370929512550053_3759662209380952117_c7824da12f4964b05a4ce9002dec8035_658f6f5e.jpg',
    photoCaption: 'Góc chụp hông phải: Khối tản nhiệt nhôm đen, quạt và các cổng USB/LAN.',
    explodedOffset: [0, 0.34, 0],
    focusOffset: [0.52, 0.42, 0.45],
  },
  {
    id: 'camera_imx219',
    name: 'Camera IMX219 góc rộng & Cáp dẹt CSI',
    shortName: 'Camera IMX219',
    category: 'Cảm biến thị giác phía trước',
    role: 'Thu nhận luồng hình ảnh phía trước robot với góc nhìn rộng, truyền trực tiếp về Jetson Nano qua cáp dẹt trắng để nhận diện vạch kẻ đường và vật thể.',
    specs: [
      'Cảm biến: Sony IMX219 8 Megapixel',
      'Ống kính góc rộng gắn trên giá chữ L xanh',
      'Cáp truyền dẫn: Cáp dẹt trắng MIPI CSI-2',
      'Vị trí: Mũi trước khung đĩa xanh',
    ],
    connection: 'Bắt vít trên giá đỡ nhôm xanh phía mũi robot, nối cáp trắng vào cổng CSI.',
    imageUrl:
      '/assets/aistudio/1797236060147_197370929512550053_3759662209380952117_747858b754b47c78ccb306f2bd8087fa_8a46e8ca.jpg',
    photoCaption: 'Góc chụp chính diện: Camera IMX219 trên giá đỡ xanh và cáp dẹt trắng.',
    explodedOffset: [0, 0.16, 0.34],
    focusOffset: [0.38, 0.3, 0.65],
  },
  {
    id: 'waveshare_board',
    name: 'Bo mạch mở rộng Waveshare & Màn hình OLED',
    shortName: 'Mạch Waveshare',
    category: 'Mạch điều khiển & Hiển thị',
    role: 'Tích hợp IC điều khiển động cơ, mạch sạc/bảo vệ pin 18650, công tắc nguồn, jack sạc 12.6V và màn hình OLED hiển thị IP, phần trăm pin trực tiếp.',
    specs: [
      'Giao tiếp điều khiển động cơ qua I2C',
      'Màn hình OLED tích hợp hiển thị IP & Pin',
      'Công tắc gạt ON/OFF & Cổng sạc DC 12.6V',
      'Hàng chân GPIO 40-pin kết nối mở rộng',
    ],
    connection: 'Nằm ngay dưới Jetson Nano trên 4 trụ đồng, cấp nguồn và điều khiển 2 động cơ.',
    imageUrl:
      '/assets/aistudio/1797236054808_197370929512550053_3759662209380952117_e5a2cd86372a2258b1e3a2c731df5986_ad0e66a0.jpg',
    photoCaption: 'Góc chụp cạnh bo mạch: Công tắc nguồn, màn hình OLED và chân GPIO.',
    explodedOffset: [0, 0.18, -0.08],
    focusOffset: [-0.52, 0.36, 0.48],
  },
  {
    id: 'chassis',
    name: 'Khung đĩa nhôm tròn màu xanh lá',
    shortName: 'Khung đĩa xanh',
    category: 'Kết cấu khung gầm chính',
    role: 'Tấm đế hợp kim tròn cắt CNC màu xanh lá với 2 khe khuyết cho bánh xe, chịu toàn bộ tải trọng pin, động cơ, bo mạch và giúp robot xoay tròn không vướng góc cạnh.',
    specs: [
      'Hình dạng: Đĩa tròn có 2 khe bánh xe đối xứng',
      'Vật liệu: Hợp kim nhôm sơn tĩnh điện xanh lá',
      'Liên kết: Hệ thống trụ đồng lục giác M2.5',
      'Ưu điểm: Bán kính quay 0° tại chỗ không cấn tường',
    ],
    connection: 'Đế nâng đỡ trung tâm gắn động cơ mặt dưới và bo mạch ở mặt trên.',
    imageUrl:
      '/assets/aistudio/1797236060142_197370929512550053_3759662209380952117_c7e883ea094d851c446fd1c67542016e_dbc23bf8.jpg',
    photoCaption: 'Góc chụp nghiêng: Tấm khung đĩa tròn xanh lá cùng toàn bộ cụm tầng trên.',
    explodedOffset: [0, 0, 0],
    focusOffset: [0.65, 0.38, 0.65],
  },
  {
    id: 'motors_wheels',
    name: '2 Động cơ DC giảm tốc & Bánh vành xanh',
    shortName: 'Động cơ & Bánh',
    category: 'Hệ truyền động vi sai',
    role: 'Hai động cơ trụ bạc gắn đối xứng trục giữa kết hợp cùng 2 bánh lốp gai bám đường vành xanh dương ánh kim, thực hiện tiến, lùi và rẽ theo cơ chế vi sai.',
    specs: [
      'Động cơ: 2× Motor DC giảm tốc thân trụ kim loại',
      'Tích hợp Encoder phản hồi tốc độ quay',
      'Bánh xe: Lốp cao su gai + Vành hợp kim xanh 10 chấu',
      'Bố trí: Mặt dưới tâm ngang khung đĩa',
    ],
    connection: 'Bắt vít dưới mặt đáy khung xanh, dây tín hiệu đi xuyên khe lên bo Waveshare.',
    imageUrl:
      '/assets/aistudio/1797236060160_197370929512550053_3759662209380952117_224ebdc1770db025fce6fe88805ec549_118c5e1e.jpg',
    photoCaption: 'Góc chụp mặt đáy: 2 động cơ trụ bạc và cặp bánh lốp gai đối xứng.',
    explodedOffset: [0, -0.2, 0],
    focusOffset: [0.65, 0.24, 0.35],
  },
  {
    id: 'caster_wheel',
    name: '2 Bánh xe đa hướng (Trước & Sau)',
    shortName: 'Bánh đa hướng',
    category: 'Cơ cấu cân bằng 360°',
    role: 'Hai bánh xe xoay tự do 360° đặt ở mũi trước và đuôi sau giúp giữ thăng bằng tuyệt đối cho khung tròn khi robot tăng tốc hoặc phanh gấp.',
    specs: [
      'Số lượng: 2 cụm bánh xoay (mũi trước & đuôi sau)',
      'Khung càng thép mạ sáng, bánh cao su chịu lực',
      'Góc xoay: Tự do 360° theo chiều di chuyển',
    ],
    connection: 'Bắt cố định bằng 4 ốc vít ở vị trí trước và sau mặt dưới khung xanh.',
    imageUrl:
      '/assets/aistudio/1797236060160_197370929512550053_3759662209380952117_224ebdc1770db025fce6fe88805ec549_118c5e1e.jpg',
    photoCaption: 'Góc chụp mặt đáy: Hai cụm bánh xe xoay đa hướng ở hai đầu khung tròn.',
    explodedOffset: [0, -0.28, 0],
    focusOffset: [-0.45, 0.22, -0.55],
  },
  {
    id: 'power_bank',
    name: 'Khối Pin Li-ion 18650 (Tầng giữa)',
    shortName: 'Khối Pin 18650',
    category: 'Hệ thống nguồn di động',
    role: 'Cung cấp năng lượng cho cả Jetson Nano, RPLIDAR và hai động cơ DC thông qua khay pin đặt gọn dưới gầm bo mạch Waveshare giúp hạ thấp trọng tâm.',
    specs: [
      'Loại cell: Pin sạc Li-ion 18650 dòng xả cao',
      'Điện áp sạc: 12.6V qua mạch bảo vệ tích hợp',
      'Vị trí: Khoang giữa dưới bo mạch Waveshare',
    ],
    connection: 'Lắp đặt trong khay giữ cố định giữa tầng đĩa xanh và bo mạch mở rộng.',
    imageUrl:
      '/assets/aistudio/1797236060157_197370929512550053_3759662209380952117_412f43ae08d1e6853841061551c22bed_ac127ec2.jpg',
    photoCaption: 'Góc chụp phía sau: Khối cell pin màu xanh ngọc nằm giữa hai tầng khung.',
    explodedOffset: [0, 0.08, -0.32],
    focusOffset: [-0.52, 0.3, -0.52],
  },
  {
    id: 'wifi_antennas',
    name: '2 Anten Wi-Fi kép (Phía sau)',
    shortName: 'Anten Wi-Fi',
    category: 'Truyền thông không dây',
    role: 'Tăng cường độ phủ sóng Wi-Fi băng tần kép để truyền hình ảnh camera, dữ liệu LiDAR về máy tính và điều khiển JetBot ổn định trong phòng thực hành.',
    specs: [
      'Chuẩn: Dual-band 2.4 GHz / 5 GHz (Card M.2)',
      'Thiết kế: 2 thanh anten độ lợi cao gắn đối xứng',
      'Đầu nối: Khớp đồng SMA + dây đồng trục IPEX',
    ],
    connection: 'Bắt ren xuyên qua mép sau khung đĩa xanh, dây đen dẫn lên card Wi-Fi Jetson Nano.',
    imageUrl:
      '/assets/aistudio/1797236054785_197370929512550053_3759662209380952117_0fa96eea29c197fd483153502b03b81a_973f6295.jpg',
    photoCaption: 'Góc chụp sau lưng: Cặp anten Wi-Fi đen cao dựng đối xứng hai bên.',
    explodedOffset: [0, 0.25, -0.36],
    focusOffset: [-0.52, 0.45, -0.55],
  },
];

export interface BotModeInfo {
  id: BotMode;
  title: string;
  subtitle: string;
  description: string;
  algorithmNote: string;
}

export const BOT_MODES: BotModeInfo[] = [
  {
    id: 'manual',
    title: 'Điều khiển thủ công',
    subtitle: 'Phím W/A/S/D · Mũi tên · PWM',
    description:
      'Người dùng trực tiếp lái robot bằng bàn phím, cụm phím ảo hoặc thanh trượt PWM của từng động cơ trái/phải.',
    algorithmNote: 'Tín hiệu điều khiển gửi trực tiếp tới bộ điều tốc vi sai L/R.',
  },
  {
    id: 'obstacle_avoidance',
    title: 'Tránh vật cản AI',
    subtitle: 'RPLIDAR + Camera · Tự hành',
    description:
      'Cảm biến quét phía trước phát hiện cọc tiêu và khối cản trong vùng nguy hiểm, tự động giảm tốc và rẽ sang hướng thông thoáng.',
    algorithmNote: 'Phân loại Blocked / Free và tính toán độ lệch góc né tránh.',
  },
  {
    id: 'line_following',
    title: 'Bám làn đường',
    subtitle: 'Camera IMX219 · Điều khiển PD',
    description:
      'Camera góc rộng phía trước bám theo đường chạy khép kín trên sân thử nghiệm bằng cách hiệu chỉnh tốc độ hai bánh theo độ lệch tâm.',
    algorithmNote: 'Sai số ngang (Cross-track error) -> Bù góc lái tỷ lệ & vi phân.',
  },
  {
    id: 'object_following',
    title: 'Theo dõi mục tiêu',
    subtitle: 'Bám đuổi khối mục tiêu xanh',
    description:
      'Nhấn vào mặt sàn 3D để đặt khối mục tiêu. JetBot tự xoay hướng và bám theo, giữ khoảng cách an toàn 0.65 m.',
    algorithmNote: 'Tính tâm mục tiêu & khoảng cách để điều tốc tự động.',
  },
];
