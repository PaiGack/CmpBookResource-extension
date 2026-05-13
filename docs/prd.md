编写一个浏览器插件，支持输入一个 url 提取其中的数据，例如下面的提取规则，同时支持 id 上下增加/减少的功能

支持导出 为 html 显示 名称 以及翻页的各个 资源的名称、资源大小、页面url 为表格


例：

请求 http://qr.cmpedu.com/CmpBookResource/show_resource.do?id=188971

响应

```html
<!DOCTYPE html>
<html lang="zh-cn">
	<head>
		<meta charset="utf-8">
		
		<title>机械工业出版社</title>
		<link rel="icon" type="image/x-icon" href="https://qrcode.cmpkgs.com/img/favicon.ico">
		<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
		<link rel="stylesheet" type="text/css"  href="https://qrcode.cmpkgs.com/mp4/css/index.css" />
		<script  src="https://qrcode.cmpkgs.com/mp4/js/jquery-1.7.2.min.js" type="text/javascript" charset="utf-8"></script>
		<script  src="https://qrcode.cmpkgs.com/mp4/js/common.js" type="text/javascript" charset="utf-8"></script>

		<link rel="stylesheet" href="https://g.alicdn.com/de/prismplayer/2.8.8/skins/default/aliplayer-min.css" />
  <script type="text/javascript" charset="utf-8" src="https://g.alicdn.com/de/prismplayer/2.8.8/aliplayer-min.js"></script>
  <!-- 请下载之后使用 -->
  <script type="text/javascript" charset="utf-8" src="https://qrcode.cmpkgs.com/mp4/js/aliplayercomponents-1.0.5.min.js"></script>
	</head>
	<body>
		<div class="head">
			<div class="head_top">
				<!--  
				<a class="fanhui"></a>
				-->
				<div class="head_title">
					
					<img src="https://qrcode.cmpkgs.com/img/logo.png" >
				</div>				
			</div>			
		</div>
		<div class="main_box">
			<div id="player-con"></div>
			<div class="video_info">
				<p class="video_title">Rust实战项目开发</p>
				
				<p>资源名称：3.1.2-JSON序列化和反序列化</p>
				<p>资源大小：12.763MB</p>
			</div>
		</div>		
	</body>
	<script>
	
	var curl="";
	if(false){
		curl='https://qrcode.cmpkgs.com/project/imgs/mp42.jpg';
	}else{
		curl='https://qrcode.cmpkgs.com/project/imgs/mp4.jpg';
	}
  	var player = new Aliplayer({
    	id: "player-con",
    	source: "https:\/\/qrcode.cmpkgs.com\/4790\/res_188971_OnfoG9.mp4",
    	width: "100%",
    	height:"300px",
    	cover: curl,
    	autoplay: false,
    	isLive: false,
		playsinline: true,
    	preload: true,
    	controlBarVisibility: "hover",
    	useH5Prism: true
  	}, function (player) {
    	console.log("The player is created");
  	});
  	</script>
</html>
```


提取出 

				<p class="video_title">Rust实战项目开发</p>
				<p>资源名称：3.1.2-JSON序列化和反序列化</p>
				<p>资源大小：12.763MB</p>

构建 

- 名称：Rust实战项目开发
- 资源名称：3.1.2-JSON序列化和反序列化
- 资源大小：12.763MB
