import type { ComicListScene, PluginInfo } from "breeze-plugin-kit";
import { PLUGIN_ID } from "./common";

export const recentScene: ComicListScene = {
  title: "最近更新",
  source: PLUGIN_ID,
  body: {
    type: "pluginPagedComicList",
    request: {
      fnPath: "getHomeRecent",
      core: {},
      extern: {
        source: "recent",
        mode: "recent",
      },
    },
  },
};

export const rankingScene: ComicListScene = {
  title: "排行榜",
  source: PLUGIN_ID,
  body: {
    type: "pluginPagedComicList",
    request: {
      fnPath: "getHomeRanking",
      core: {},
      extern: {
        source: "ranking",
        mode: "ranking",
        orderBy: "MONTH_VIEWS",
      },
    },
  },
  filter: {
    fnPath: "getHomeRankingFilterBundle",
    extern: {
      source: "ranking",
      mode: "ranking",
      orderBy: "MONTH_VIEWS",
    },
  },
};

export const categoryScene: ComicListScene = {
  title: "分类",
  source: PLUGIN_ID,
  body: {
    type: "pluginPagedComicList",
    request: {
      fnPath: "getHomeCategory",
      core: {},
      extern: {
        source: "category",
        mode: "category",
        categoryId: "0",
        orderBy: "DATE_UPDATED",
        status: "",
      },
    },
  },
  filter: {
    fnPath: "getHomeCategoryFilterBundle",
    extern: {
      source: "category",
      mode: "category",
      categoryId: "0",
      orderBy: "DATE_UPDATED",
      status: "",
    },
  },
};

export type CloudFavoriteSource = "favorites" | "bookshelf";

export function buildCloudFavoriteScene(favoriteSource: CloudFavoriteSource): ComicListScene {
  const extern = {
    source: "cloudFavorite",
    favoriteSource,
    order: favoriteSource === "favorites" ? "COMIC_DATE_UPDATED" : "DATE_UPDATED",
  };
  return {
    title: favoriteSource === "favorites" ? "喜爱列表" : "书柜",
    source: PLUGIN_ID,
    body: {
      type: "pluginPagedComicList",
      request: {
        fnPath: "getCloudFavoriteData",
        core: {},
        extern,
      },
    },
    filter: {
      fnPath: "getCloudFavoriteFilterBundle",
      extern,
    },
  };
}

export function buildPluginInfo(): PluginInfo {
  return {
    name: "Komiic",
    uuid: PLUGIN_ID,
    iconUrl:
      "https://raw.githubusercontent.com/deretame/Breeze-plugin-komiic/main/assets/app_icon.webp",
    describe: "Komiic 漫画源插件",
    version: "0.1.2",
    home: "https://github.com/deretame/Breeze-plugin-komiic",
    updateUrl: "https://api.github.com/repos/deretame/Breeze-plugin-komiic/releases/latest",
    npmName: "breeze-plugin-komiic",
    haveHome: true,
    haveCloudFavorite: true,
    function: [
      {
        id: "recent",
        title: "最近更新",
        action: {
          type: "openComicList" as const,
          payload: {
            scene: recentScene,
          },
        },
      },
      {
        id: "ranking",
        title: "排行榜",
        action: {
          type: "openComicList" as const,
          payload: {
            scene: rankingScene,
          },
        },
      },
      {
        id: "category",
        title: "分类",
        action: {
          type: "openComicList" as const,
          payload: {
            scene: categoryScene,
          },
        },
      },
      {
        id: "cloudFavorite",
        title: "云端收藏",
        action: {
          type: "openCloudFavorite" as const,
          payload: { title: "云端收藏" },
        },
      },
    ],
  };
}

export function buildManifestInfo(): PluginInfo {
  return buildPluginInfo();
}
