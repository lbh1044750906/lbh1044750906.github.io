爱好、风景与配色色块图存放说明
==============================
1. 将你的台球观赛照、各地旅游风景照、配色色块图或设计参考图放进当前目录（static/assets/img/hobbies/），建议使用横向 16:10 或 3:2 比例、单张控制在 300 KB 以内的 .jpg / .png 文件。
2. 打开 contents/hobbies.md，按文件内的注释示例复制新增：
   - 新增一条时间线经历：复制一个 <li class="life-entry">...</li> 块；
   - 新增一枚配色色卡（含色块、HEX 与 RGB 值）：复制一个 <div class="life-swatch">...</div> 块；
   - 新增或替换照片 / 色块图（3列自动向下换行，支持点击灯箱放大）：把 <div class="life-photo-slot">...</div> 替换成 <figure class="life-photo">...</figure> 或继续向下追加即可。
