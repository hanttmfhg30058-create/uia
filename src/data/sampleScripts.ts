export interface SampleScriptPreset {
  id: string;
  title: string;
  description: string;
  code: string;
}

export const SAMPLE_JETBOT_SCRIPTS: SampleScriptPreset[] = [
  {
    id: 'motors_individual',
    title: 'Điều khiển từng động cơ',
    description: 'Thử nghiệm từng động cơ trái/phải riêng biệt qua robot.left_motor.value và robot.right_motor.value.',
    code: `from jetbot import Robot
import time

robot = Robot()
oled.text("TEST MOTOR L/R")

print("1. Chỉ quay bánh Trái (65%)")
robot.left_motor.value = 0.65
robot.right_motor.value = 0.0
time.sleep(1.1)

print("2. Chỉ quay bánh Phải (65%)")
robot.left_motor.value = 0.0
robot.right_motor.value = 0.65
time.sleep(1.1)

print("3. Chạy thẳng 2 bánh đồng tốc")
robot.set_motors(0.7, 0.7)
time.sleep(1.2)

print("4. Xoay ngược chiều tại chỗ")
robot.left_motor.value = 0.55
robot.right_motor.value = -0.55
time.sleep(1.0)

robot.stop()
oled.text("HOAN THANH TEST")
print("Đã kiểm tra xong 2 động cơ!")`,
  },
  {
    id: 'square',
    title: 'Chạy hình vuông',
    description: 'Dùng vòng lặp for để JetBot tiến thẳng và rẽ phải 4 lần tạo thành quỹ đạo vuông.',
    code: `from jetbot import Robot
import time

robot = Robot()
oled.text("CHAY HINH VUONG")

for i in range(4):
    print("Cạnh", i + 1, ": Tiến thẳng")
    robot.forward(0.65)
    time.sleep(1.25)
    print("Rẽ phải 90 độ")
    robot.right(0.55)
    time.sleep(0.75)

robot.stop()
print("Hoàn thành quỹ đạo hình vuông!")`,
  },
  {
    id: 'avoid_loop',
    title: 'Tự hành tránh vật cản',
    description: 'Đọc cảm biến khoảng cách RPLIDAR phía trước trong vòng lặp while True để tự né.',
    code: `from jetbot import Robot
import time

robot = Robot()
oled.text("LIDAR AVOID AI")

while True:
    d = front_distance()
    if d < 0.95:
        print("Cản trước:", round(d, 2), "m -> Né")
        if left_distance() > right_distance():
            robot.left(0.55)
        else:
            robot.right(0.55)
        time.sleep(0.42)
    else:
        robot.forward(0.62)
        time.sleep(0.08)`,
  },
  {
    id: 'line_pid_code',
    title: 'Bám làn đường bằng Code',
    description: 'Đọc sai số vạch kẻ track_error() để điều chỉnh trực tiếp 2 bánh xe giữ làn.',
    code: `from jetbot import Robot
import time

robot = Robot()
oled.text("CODE LINE TRACK")
base = 0.52

while True:
    err = track_error()
    steer = clamp(err * 0.42, -0.35, 0.35)
    robot.left_motor.value = base + steer
    robot.right_motor.value = base - steer
    time.sleep(0.05)`,
  },
  {
    id: 'zigzag',
    title: 'Chạy đường Zích-Zắc',
    description: 'Điều khiển tốc độ hai bánh lệch nhau bằng set_motors() để lượn sóng.',
    code: `from jetbot import Robot
import time

robot = Robot()
oled.text("ZIG-ZAG DRIVE")

for i in range(3):
    print("Nhịp lượn phải", i + 1)
    robot.set_motors(0.78, 0.34)
    time.sleep(0.9)
    print("Nhịp lượn trái", i + 1)
    robot.set_motors(0.34, 0.78)
    time.sleep(0.9)

robot.stop()
print("Kết thúc bài chạy zích-zắc!")`,
  },
];
