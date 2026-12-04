include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-mii-mux
PKG_RELEASE:=1
PKG_LICENSE:=GPL-2.0-only
include $(INCLUDE_DIR)/package.mk

define Package/luci-app-mii-mux
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=MII mux port status and health policy
  PKGARCH:=all
  DEPENDS:=+luci-base +rpcd-mod-mii-mux
endef

define Build/Compile
endef

define Package/luci-app-mii-mux/install
	$(INSTALL_DIR) $(1)/www/luci-static/resources/view/network $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) ./files/mii-mux.js $(1)/www/luci-static/resources/view/network/
	$(INSTALL_DATA) ./files/menu.json $(1)/usr/share/luci/menu.d/luci-app-mii-mux.json
endef

$(eval $(call BuildPackage,luci-app-mii-mux))
