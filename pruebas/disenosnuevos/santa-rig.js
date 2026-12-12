const SANTA_SIZE = [1254, 1254];
const REINDEER_SIZE = [1536, 1024];
const TURN = 2 * Math.PI;
const RAD = Math.PI / 180;

// Masks and pivots are in the reference images' original pixel coordinates.
const wave = {
  pivot: [774, 410],
  moving: [[711, 304], [728, 65], [975, 63], [986, 395], [864, 454], [758, 449], [712, 378]],
  cut: [[711, 304], [728, 65], [975, 63], [986, 395], [883, 417], [824, 404], [764, 374], [724, 344]]
};

const frontGait = [[-12, -43], [-23, -20], [10, 17], [27, 32], [8, 18]];
const rearGait = [[-28, 32], [-15, 42], [10, -13], [22, -31], [4, -4]];

const legs = [
  {
    far: true, phase: .35, gait: rearGait, pivot: [603, 646], joint: [444, 759],
    upper: [[570, 628], [668, 637], [640, 685], [548, 722], [481, 777], [428, 798], [392, 779], [385, 748], [451, 702]],
    lower: [[421, 725], [467, 727], [504, 756], [479, 779], [552, 822], [594, 854], [631, 947], [609, 985], [548, 970], [501, 906], [456, 836], [382, 798]],
    cut: [[570, 655], [656, 665], [650, 700], [558, 738], [506, 779], [597, 828], [638, 973], [548, 987], [460, 906], [380, 805], [372, 735]]
  },
  {
    far: true, phase: .14, gait: frontGait, pivot: [1004, 640], joint: [1100, 741],
    upper: [[938, 637], [1009, 635], [1075, 670], [1143, 715], [1151, 755], [1120, 789], [1071, 777], [1033, 739], [952, 709]],
    lower: [[1075, 716], [1131, 717], [1151, 752], [1123, 790], [1069, 837], [967, 885], [881, 903], [875, 850], [933, 801], [1025, 780]],
    cut: [[946, 676], [1023, 675], [1094, 682], [1159, 716], [1161, 763], [1114, 825], [980, 886], [872, 901], [872, 840], [931, 797], [1065, 744], [1020, 715]]
  },
  {
    far: false, phase: .15, gait: rearGait, pivot: [480, 572], joint: [281, 720],
    upper: [[455, 505], [542, 510], [597, 555], [595, 622], [571, 664], [494, 700], [423, 717], [328, 764], [252, 770], [230, 722], [266, 673], [358, 634], [407, 566]],
    lower: [[279, 677], [346, 697], [325, 750], [257, 817], [181, 942], [126, 1024], [33, 1024], [48, 953], [128, 876], [197, 764], [235, 692]],
    cut: [[423, 589], [494, 581], [554, 621], [574, 676], [484, 727], [345, 765], [255, 840], [163, 989], [123, 1024], [25, 1024], [42, 940], [107, 866], [198, 724], [255, 670], [347, 636]]
  },
  {
    far: false, phase: .9, gait: frontGait, pivot: [1068, 604], joint: [1273, 659],
    upper: [[1011, 565], [1067, 547], [1135, 584], [1190, 597], [1274, 601], [1321, 635], [1321, 688], [1216, 705], [1092, 698], [1031, 674]],
    lower: [[1240, 616], [1290, 613], [1330, 636], [1315, 711], [1260, 829], [1202, 890], [1127, 899], [1129, 835], [1178, 772], [1227, 694]],
    cut: [[1091, 589], [1148, 588], [1210, 598], [1279, 603], [1329, 633], [1331, 685], [1284, 794], [1237, 864], [1205, 894], [1120, 897], [1127, 822], [1183, 757], [1210, 700], [1110, 707], [1048, 680]]
  }
];

async function loadImage(filename) {
  const image = new Image();
  image.src = new URL(filename, import.meta.url).href;
  await image.decode();
  return image;
}

function path(points) {
  const shape = new Path2D();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  return shape;
}

function texture(image, [width, height], region, exclusions = []) {
  const left = region ? Math.min(...region.map(([x]) => x)) : 0;
  const top = region ? Math.min(...region.map(([, y]) => y)) : 0;
  const right = region ? Math.max(...region.map(([x]) => x)) : width;
  const bottom = region ? Math.max(...region.map(([, y]) => y)) : height;
  const scale = image.naturalWidth / width;
  const sprite = document.createElement('canvas');
  sprite.width = Math.ceil((right - left) * scale);
  sprite.height = Math.ceil((bottom - top) * scale);
  const context = sprite.getContext('2d');
  context.scale(scale, scale);
  context.translate(-left, -top);
  if (region) context.clip(path(region));
  context.drawImage(image, 0, 0, width, height);
  context.globalCompositeOperation = 'destination-out';
  for (const exclusion of exclusions) context.fill(path(exclusion));
  return target => target.drawImage(sprite, left, top, sprite.width / scale, sprite.height / scale);
}

function rotateAt(context, [x, y], angle) {
  context.translate(x, y);
  context.rotate(angle);
  context.translate(-x, -y);
}

function smooth(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function paintLeg(context, leg, stride) {
  const step = ((stride + leg.phase) % 1) * leg.gait.length;
  const key = Math.floor(step);
  const a = leg.gait[key];
  const b = leg.gait[(key + 1) % leg.gait.length];
  const weight = smooth(step - key);
  context.save();
  rotateAt(context, leg.pivot, (a[0] + (b[0] - a[0]) * weight) * RAD);
  context.save();
  rotateAt(context, leg.joint, (a[1] + (b[1] - a[1]) * weight) * RAD);
  leg.paintLower(context);
  context.restore();
  leg.paintUpper(context);
  context.restore();
}

export async function createFlightScene() {
  const [santaImage, deerImage] = await Promise.all([
    loadImage('./santa-saludo.webp'),
    loadImage('./reno-galope.webp')
  ]);
  const width = 1200;
  const height = 435;
  const waveArm = texture(santaImage, SANTA_SIZE, wave.moving);
  const sleighBody = texture(santaImage, SANTA_SIZE, null, [wave.cut]);
  const deerBody = texture(deerImage, REINDEER_SIZE, null, legs.map(leg => leg.cut));
  const movingLegs = legs.map(leg => ({
    ...leg,
    paintUpper: texture(deerImage, REINDEER_SIZE, leg.upper),
    paintLower: texture(deerImage, REINDEER_SIZE, leg.lower)
  }));
  const farLegs = movingLegs.filter(leg => leg.far);
  const nearLegs = movingLegs.filter(leg => !leg.far);
  const team = [
    { x: 304, y: 96, phase: .15, scale: .223 },
    { x: 568, y: 74, phase: .46, scale: .223 },
    { x: 838, y: 49, phase: .76, scale: .223 }
  ];

  return {
    width,
    height,
    draw(context, seconds, progress) {
      context.clearRect(0, 0, width, height);
      const santaY = 49 + Math.sin(seconds * 4.5) * 3;
      const deer = team.map(member => {
        const stride = seconds * 1.46 + member.phase;
        return { ...member, stride, y: member.y + Math.sin(stride * TURN) * 7 };
      });

      // A little slack in the reins follows the team as it rises and falls.
      let hitch = [323, santaY + 207];
      context.beginPath();
      for (const member of deer) {
        const harness = [member.x + member.scale * 1000, member.y + member.scale * 580];
        context.moveTo(...hitch);
        context.quadraticCurveTo((hitch[0] + harness[0]) / 2, Math.max(hitch[1], harness[1]) + 12, ...harness);
        hitch = [member.x + member.scale * 1140, member.y + member.scale * 540];
      }
      context.strokeStyle = '#51321f';
      context.lineWidth = 4;
      context.stroke();
      context.strokeStyle = '#a87d4d';
      context.lineWidth = 1.4;
      context.stroke();

      for (const member of [...deer].reverse()) {
        context.save();
        context.translate(member.x, member.y);
        context.scale(member.scale, member.scale);
        rotateAt(context, [770, 550], Math.sin(member.stride * TURN + 1) * .035);
        for (const leg of farLegs) paintLeg(context, leg, member.stride);
        deerBody(context);
        for (const leg of nearLegs) paintLeg(context, leg, member.stride);
        context.restore();
      }

      context.save();
      context.translate(0, santaY);
      context.scale(.301, .301);
      const greeting = smooth((progress - .23) / .12) * smooth((.78 - progress) / .14);
      context.save();
      rotateAt(context, wave.pivot, .07 + greeting * (.08 + Math.sin(seconds * TURN * 1.25) * .25));
      waveArm(context);
      context.restore();
      sleighBody(context);
      context.restore();
    }
  };
}
